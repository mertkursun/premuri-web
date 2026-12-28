import { useInfiniteQuery, useQuery, type InfiniteData } from "@tanstack/react-query";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchCareDay, fetchCarePlan } from "../../services/facility/care";
import { fetchFamilySummarySettings, fetchResidentFamilySummary } from "../../services/facility/familySummary";
import { fetchIncidentDetail, fetchIncidents } from "../../services/facility/incidents";
import { fetchExpectedReturns, isAway, type AwayStatus } from "../../services/facility/residents";
import { fetchUnitMar } from "../../services/facility/unitMar";
import { fetchVisitors } from "../../services/facility/visitors";
import type { Resident } from "../../types/facility";
import type { CareDay, CarePlan, FamilySummarySettings, IncidentDetail, IncidentPage, IncidentQuery, UnitMar, VisitorList, VisitorQuery } from "../../types/facilityGaps2";
import { facilityKeys as keys } from "./keys";

/**
 * Reads of gaps plan 2 (CARE-HOME-API §12). Each list writes one audit row on the server: once per mount and per change
 * of what is asked, never on focus, on reconnect or on a timer; the user refreshes with the button of the page.
 */
const AUDITED = { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false, staleTime: Infinity } as const;
/** A read whose failure is shown where the value would be, never retried behind the user's back. */
const OPTIONAL = { retry: false } as const;

export const useVisitors = (orgId: string, facilityId: string, query: VisitorQuery) =>
  useQuery<VisitorList, OrgError>({ queryKey: keys.visitors(orgId, facilityId, query.day, query.unitId, query.isOpenOnly), queryFn: () => orThrow(fetchVisitors(facilityId, query)), ...AUDITED });

/** Newest first; the next page is asked with the `nextCursor` of the last one. */
export const useIncidents = (orgId: string, facilityId: string, query: IncidentQuery) =>
  useInfiniteQuery<IncidentPage, OrgError, InfiniteData<IncidentPage, string | null>, readonly unknown[], string | null>({
    queryKey: keys.incidents(orgId, facilityId, query.from, query.to, query.unitId, query.kind, query.status),
    queryFn: ({ pageParam }) => orThrow(fetchIncidents(facilityId, query, pageParam)),
    initialPageParam: null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    ...AUDITED,
  });
export const useIncident = (orgId: string, incidentId: string) =>
  useQuery<IncidentDetail, OrgError>({ queryKey: keys.incident(orgId, incidentId), queryFn: () => orThrow(fetchIncidentDetail(incidentId)), ...AUDITED });

export const useCareDay = (orgId: string, facilityId: string, unitId: string | null, day: string | null) =>
  useQuery<CareDay, OrgError>({ queryKey: keys.careDay(orgId, facilityId, unitId, day), queryFn: () => orThrow(fetchCareDay(facilityId, unitId, day)), ...AUDITED });
export const useCarePlan = (orgId: string, orgPatientId: string, isEnabled: boolean) =>
  useQuery<CarePlan, OrgError>({ queryKey: keys.carePlan(orgId, orgPatientId), queryFn: () => orThrow(fetchCarePlan(orgPatientId)), enabled: isEnabled, ...AUDITED });

export const useFamilySummarySettings = (orgId: string, facilityId: string) =>
  useQuery<FamilySummarySettings, OrgError>({ queryKey: keys.familySummary(orgId, facilityId), queryFn: () => orThrow(fetchFamilySummarySettings(facilityId)), ...OPTIONAL });
export const useResidentFamilySummary = (orgId: string, orgPatientId: string) =>
  useQuery<boolean, OrgError>({ queryKey: keys.residentFamilySummary(orgId, orgPatientId), queryFn: () => orThrow(fetchResidentFamilySummary(orgPatientId)), ...OPTIONAL });

/** Asked only while somebody is out; a failure leaves the list without return dates. */
export function useExpectedReturns(orgId: string, facilityId: string, residents: readonly Resident[] | undefined) {
  const away = new Map<string, AwayStatus>((residents ?? []).flatMap((resident) => (isAway(resident.status) ? [[resident.orgPatientId, resident.status] as const] : [])));
  const signature = [...away].map(([id, status]) => `${id}:${status}`).sort().join(",");
  return useQuery<Map<string, string>, OrgError>({ queryKey: keys.expectedReturns(orgId, facilityId, signature), queryFn: () => orThrow(fetchExpectedReturns(away)), enabled: away.size > 0, ...OPTIONAL });
}

/** The chart of the print view: asked when it opens (one audit row) and dropped from the cache when it closes. */
export const useUnitMar = (orgId: string, facilityId: string, unitId: string, day: string) =>
  useQuery<UnitMar, OrgError>({ queryKey: keys.unitMar(orgId, facilityId, unitId, day), queryFn: () => orThrow(fetchUnitMar(facilityId, unitId, day, "view")), ...AUDITED, gcTime: 0 });
