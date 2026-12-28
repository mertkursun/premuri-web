import { useQuery } from "@tanstack/react-query";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchIncidentSuggestions } from "../../services/facility/incidentSuggestions";
import type { IncidentSuggestion } from "../../types/facilityG2bIncidents";

export const incidentSuggestionKeys = {
  list: (orgId: string, facilityId: string) => ["pc", "org", orgId, "facility", "incident-suggestions", facilityId] as const,
};

/** Asked once per mount; a failure (or a server without the function) leaves the page without the banner. */
export const useIncidentSuggestions = (orgId: string, facilityId: string) =>
  useQuery<IncidentSuggestion[], OrgError>({ queryKey: incidentSuggestionKeys.list(orgId, facilityId), queryFn: () => orThrow(fetchIncidentSuggestions(facilityId)), retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false, staleTime: Infinity });
