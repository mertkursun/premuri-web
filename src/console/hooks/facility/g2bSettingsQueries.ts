import { useQuery } from "@tanstack/react-query";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchReadiness, fetchRetention, type FamilySummaryReadiness, type RetentionSummary } from "../../services/facility/familySummary";

const ONCE = { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false, staleTime: Infinity } as const;
export const g2bSettingsKeys = {
  readiness: (orgId: string, facilityId: string) => ["pc", "org", orgId, "facility", "family-summary-readiness", facilityId] as const,
  retention: (orgId: string) => ["pc", "org", orgId, "facility", "retention-summary"] as const,
};
export const useFamilySummaryReadiness = (orgId: string, facilityId: string) =>
  useQuery<FamilySummaryReadiness, OrgError>({ queryKey: g2bSettingsKeys.readiness(orgId, facilityId), queryFn: () => orThrow(fetchReadiness(facilityId)), ...ONCE });
export const useRetentionSummary = (orgId: string, isEnabled: boolean) =>
  useQuery<RetentionSummary, OrgError>({ queryKey: g2bSettingsKeys.retention(orgId), queryFn: () => orThrow(fetchRetention()), enabled: isEnabled, ...ONCE });
