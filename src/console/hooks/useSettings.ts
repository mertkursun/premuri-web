import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useOrg } from "../auth/orgContext";
import { fetchSettingsChanges, type SettingsChange } from "../services/audit";
import { orThrow } from "../services/call";
import type { OrgError } from "../services/errors";
import { fetchPolicy, fetchSettings, updateSettings } from "../services/orgSettings";
import type { OrgPolicy, OrgSettings, OrgSettingsPatch } from "../types/org";
import { showFlash } from "./flash";
import { keys } from "./queryKeys";
import { useOrgAction } from "./useOrgAction";
import { useOrgScope } from "./useOrgScope";

export const useOrgSettings = (orgId: string) => useQuery<OrgSettings, OrgError>({ queryKey: keys.settings(orgId), queryFn: () => orThrow(fetchSettings(orgId)) });
export const usePolicy = () => useQuery<OrgPolicy, OrgError>({ queryKey: keys.policy(), queryFn: () => orThrow(fetchPolicy()) });
/** The audit log is closed to coordinators, so they get no "last change" line. */
export const useSettingsChanges = (orgId: string, isEnabled: boolean) => useQuery<SettingsChange[], OrgError>({ queryKey: keys.settingsChanges(orgId), queryFn: () => orThrow(fetchSettingsChanges(orgId)), enabled: isEnabled });

/** Saves one section. Name and time zone also live in the membership list, which is read again. */
export function useSaveSettings() {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const { reload } = useOrg();
  const action = useOrgAction();
  const save = async (patch: OrgSettingsPatch): Promise<boolean> => {
    const result = await action.run(() => updateSettings(orgId, patch), [keys.settings(orgId)]);
    if (!result.ok) return false;
    showFlash(t("settings.saved"));
    if ("name" in patch || "timezone" in patch) await reload().catch(() => []);
    return true;
  };
  return { ...action, save };
}
