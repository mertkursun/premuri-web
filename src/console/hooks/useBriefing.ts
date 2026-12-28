import { useQuery } from "@tanstack/react-query";
import type { Briefing } from "../lib/briefingModel";
import { fetchBriefing } from "../services/briefing";
import type { OrgError } from "../services/errors";
import { keys } from "./queryKeys";
import { useOrgScope } from "./useOrgScope";

const REFRESH_MS = 60_000;

/** `isFresh`: read again on arrival, for a page that filters by the ids in the answer. */
export function useBriefing(facilityId: string | null, isEnabled: boolean, isFresh = false) {
  const { orgId } = useOrgScope();
  return useQuery<Briefing | null, OrgError>({
    queryKey: [...keys.org(orgId), "briefing", facilityId],
    queryFn: () => fetchBriefing(orgId, facilityId),
    enabled: isEnabled,
    refetchInterval: REFRESH_MS,
    ...(isFresh ? { refetchOnMount: "always" as const } : {}),
  });
}
