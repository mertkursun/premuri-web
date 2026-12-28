import { useQuery } from "@tanstack/react-query";
import { useOrg } from "../auth/orgContext";
import { fetchAiState, type AiState } from "../services/consoleAi";
import type { OrgError } from "../services/errors";
import { keys } from "./queryKeys";

const STALE_MS = 60_000;

/** Under the settings key: saving the organisation's AI switch reads this again. */
export const aiStateKey = (orgId: string) => [...keys.settings(orgId), "aiState"] as const;

/** `data === null`: the server has no console AI for this organisation; nothing new is drawn. */
export function useAiState() {
  const { selectedOrgId } = useOrg();
  return useQuery<AiState | null, OrgError>({
    queryKey: aiStateKey(selectedOrgId ?? ""),
    queryFn: () => fetchAiState(selectedOrgId ?? ""),
    enabled: selectedOrgId !== null,
    staleTime: STALE_MS,
    retry: false,
  });
}

export function useHasFeature(feature: string): boolean {
  return useAiState().data?.features.includes(feature) === true;
}
