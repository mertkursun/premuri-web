import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrg } from "../auth/orgContext";
import { checkLogoFile, type LogoProblem } from "../lib/logoModel";
import { fetchLogoDataUrl, removeLogo, uploadLogo } from "../services/orgLogo";
import { showFlash } from "./flash";
import { keys } from "./queryKeys";
import { useOrgAction } from "./useOrgAction";

/** A logo's address never changes its content, so one read lasts for the session. */
const logoQuery = (path: string) => ({ queryKey: keys.logo(path), queryFn: () => fetchLogoDataUrl(path), staleTime: Infinity, retry: false, refetchOnWindowFocus: false }) as const;

/** The chosen organization's logo as a `data:` address. Nothing is requested for an organization without a logo; `retry` reads a logo that could not be shown again. */
export function useLogoImage() {
  const path = useOrg().selected?.logoPath ?? null;
  const query = useQuery<string | null>({ ...logoQuery(path ?? ""), enabled: path !== null });
  return { hasLogo: path !== null, url: query.data ?? null, isLoading: path !== null && (query.isPending || query.isRefetching), retry: () => void query.refetch() };
}

/** For a PDF made on demand: the logo, or null (no logo, or it cannot be read: the report is made without it). */
export function useLogoForPdf(): () => Promise<string | null> {
  const client = useQueryClient();
  const path = useOrg().selected?.logoPath ?? null;
  return useCallback(() => (path === null ? Promise.resolve(null) : client.fetchQuery(logoQuery(path)).catch(() => null)), [client, path]);
}

/** Upload and removal for the owner. The logo's name lives in the membership list, which is read again after a change. */
export function useLogoActions() {
  const { t } = useTranslation("console");
  const { selected, reload } = useOrg();
  const action = useOrgAction();
  const [problem, setProblem] = useState<LogoProblem | null>(null);
  const orgId = selected?.orgId ?? "";
  const isDemo = selected?.isDemo === true;
  const finish = async (isOk: boolean, message: string): Promise<boolean> => {
    if (!isOk) return false;
    showFlash(message);
    await reload().catch(() => []);
    return true;
  };
  const upload = async (file: File): Promise<boolean> => {
    if (action.isPending) return false;
    action.reset();
    const found = await checkLogoFile(file);
    setProblem(found);
    if (found) return false;
    const result = await action.run(() => uploadLogo(orgId, file, isDemo), [keys.settings(orgId)]);
    return finish(result.ok, t("settings.org.logo.uploaded"));
  };
  const remove = async (): Promise<boolean> => {
    if (action.isPending) return false;
    setProblem(null);
    const result = await action.run(() => removeLogo(orgId), [keys.settings(orgId)]);
    return finish(result.ok, t("settings.org.logo.removed"));
  };
  return { upload, remove, problem, error: action.error, isPending: action.isPending, reset: action.reset };
}
