import { useQuery } from "@tanstack/react-query";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchFacilitySwitches, fetchResidentIncidentFamily, type FacilitySwitches, type ResidentIncidentFamily } from "../../services/facility/switches";

/**
 * The state of the switches of gaps plan 2B, read from the server (CARE-HOME-API §13.15). The keys sit under the
 * organisation's root, so they go when the organisation is left; a setter refreshes its key. One try: a server
 * without the functions answers at once, and the card says so.
 */
const READ = { retry: false, refetchOnWindowFocus: false } as const;
export const switchKeys = {
  facility: (orgId: string, facilityId: string) => ["pc", "org", orgId, "facility", "switches", facilityId] as const,
  residentIncidentFamily: (orgId: string, orgPatientId: string) => ["pc", "org", orgId, "facility", "switches", "incident-family-resident", orgPatientId] as const,
};
export const useFacilitySwitches = (orgId: string, facilityId: string) =>
  useQuery<FacilitySwitches, OrgError>({ queryKey: switchKeys.facility(orgId, facilityId), queryFn: () => orThrow(fetchFacilitySwitches(facilityId)), ...READ });
export const useResidentIncidentFamily = (orgId: string, orgPatientId: string, isEnabled: boolean) =>
  useQuery<ResidentIncidentFamily, OrgError>({ queryKey: switchKeys.residentIncidentFamily(orgId, orgPatientId), queryFn: () => orThrow(fetchResidentIncidentFamily(orgPatientId)), enabled: isEnabled, ...READ });
