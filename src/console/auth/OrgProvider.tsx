import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { fetchMyMemberships } from "../services/orgSession";
import type { OrgMembership } from "../types/org";
import { useAuth } from "./authContext";
import { membershipsKey, OrgContext, type OrgState } from "./orgContext";
import { purgeOrg } from "./purge";

const SELECTED_KEY = "pc.org";
/* Only an id, so that the next login can list it first ("Son kullanılan"); no names or roles are stored. */
const LAST_USED_KEY = "pc.lastOrg";

function readStorage(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(storage: Storage, key: string, value: string | null): void {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  } catch {
    /* Private mode or a full quota: the choice simply lasts for this page only. */
  }
}

/** The user's organization memberships and the organization chosen in this tab. */
export function OrgProvider({ children }: { children: ReactNode }) {
  const { status, userId, currentAal } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(() => readStorage(window.sessionStorage, SELECTED_KEY));
  const [lastUsedOrgId, setLastUsedOrgId] = useState<string | null>(() => readStorage(window.localStorage, LAST_USED_KEY));

  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: membershipsKey(userId, currentAal),
    enabled: status === "signedIn" && userId !== null,
    queryFn: async (): Promise<OrgMembership[]> => {
      if (!userId) return [];
      const result = await fetchMyMemberships(userId);
      if (!result.ok) throw result.error;
      return result.data;
    },
  });

  const selectOrg = useCallback((orgId: string) => {
    if (selectedId !== null && selectedId !== orgId) purgeOrg(queryClient, selectedId);
    setSelectedId(orgId);
    setLastUsedOrgId(orgId);
    writeStorage(window.sessionStorage, SELECTED_KEY, orgId);
    writeStorage(window.localStorage, LAST_USED_KEY, orgId);
  }, [queryClient, selectedId]);

  const clearOrg = useCallback(() => {
    setSelectedId(null);
    writeStorage(window.sessionStorage, SELECTED_KEY, null);
  }, []);

  const { refetch } = query;
  const reload = useCallback(async () => {
    const result = await refetch();
    if (result.error) throw result.error;
    return result.data ?? [];
  }, [refetch]);

  const value = useMemo<OrgState>(() => {
    const memberships = query.data ?? [];
    const isIdle = status !== "signedIn";
    return {
      status: isIdle ? "idle" : query.isError ? "error" : query.isSuccess ? "ready" : "loading",
      memberships,
      error: query.isError ? (query.error as unknown as OrgState["error"]) : null,
      selected: memberships.find((m) => m.orgId === selectedId) ?? null,
      selectedOrgId: selectedId,
      lastUsedOrgId,
      selectOrg,
      clearOrg,
      reload,
    };
  }, [query.data, query.isError, query.isSuccess, query.error, status, selectedId, lastUsedOrgId, selectOrg, clearOrg, reload]);

  return <OrgContext value={value}>{children}</OrgContext>;
}
