import { useQuery } from "@tanstack/react-query";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchPlanVersion, fetchPlanVersions } from "../../services/facility/carePlanVersions";
import type { PlanVersionDetail, PlanVersions } from "../../types/facilityG2bCare";
import { facilityKeys } from "./keys";

/** Each read writes one audit row: once per mount, never on focus, on reconnect or on a timer. */
const AUDITED = { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false, staleTime: Infinity } as const;

export const planVersionKeys = {
  versions: (orgId: string, orgPatientId: string) => ["pc", "org", orgId, "facility", "care-plan-versions", orgPatientId] as const,
  version: (orgId: string, planId: string) => ["pc", "org", orgId, "facility", "care-plan-version", planId] as const,
};
/** What a write of a version changes: the versions, the live plan and the day's table. */
export const planRefreshKeys = (orgId: string, orgPatientId: string): readonly (readonly unknown[])[] =>
  [planVersionKeys.versions(orgId, orgPatientId), facilityKeys.carePlan(orgId, orgPatientId), facilityKeys.careDayOf(orgId)];

export const usePlanVersions = (orgId: string, orgPatientId: string, isEnabled: boolean) =>
  useQuery<PlanVersions, OrgError>({ queryKey: planVersionKeys.versions(orgId, orgPatientId), queryFn: () => orThrow(fetchPlanVersions(orgPatientId)), enabled: isEnabled, ...AUDITED });
export const usePlanVersion = (orgId: string, planId: string) =>
  useQuery<PlanVersionDetail, OrgError>({ queryKey: planVersionKeys.version(orgId, planId), queryFn: () => orThrow(fetchPlanVersion(planId)), ...AUDITED });
