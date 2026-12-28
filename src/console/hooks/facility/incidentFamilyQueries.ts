import { useQuery } from "@tanstack/react-query";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchIncidentFamilyState } from "../../services/facility/incidentFamily";
import type { IncidentFamilyState } from "../../types/facilityG2bIncidents";

export const incidentFamilyKeys = {
  state: (orgId: string, incidentId: string) => ["pc", "org", orgId, "facility", "incident-family", incidentId] as const,
};

/** The family decision of one incident; a failure leaves the section out. */
export const useIncidentFamilyState = (orgId: string, incidentId: string) =>
  useQuery<IncidentFamilyState, OrgError>({ queryKey: incidentFamilyKeys.state(orgId, incidentId), queryFn: () => orThrow(fetchIncidentFamilyState(incidentId)), retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false, staleTime: Infinity });
