import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useOrg } from "../../auth/orgContext";
import { facilityPageFor, type FacilityPage } from "../../routes/facilityPaths";
import { setModeGoneListener } from "../../services/facility/call";
import { fetchFacilityMode } from "../../services/facility/mode";
import { facilityKeys } from "./keys";

export interface FacilityMode { isOn: boolean; isPending: boolean }

/**
 * Whether the chosen organisation is in facility mode. One cheap read per organisation and session, kept until the
 * session is purged; the read cannot fail (every failure is "off"), so nothing here ever shows an error.
 */
export function useFacilityMode(): FacilityMode {
  const { selectedOrgId } = useOrg();
  const query = useQuery({
    queryKey: facilityKeys.mode(selectedOrgId ?? ""),
    queryFn: () => fetchFacilityMode(selectedOrgId ?? ""),
    enabled: selectedOrgId !== null,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  return { isOn: query.data === true, isPending: selectedOrgId !== null && query.isPending };
}

/** The facility page of an address, while the mode is on or still being read; null otherwise (the address is not a page). */
export function useFacilityPage(path: string): FacilityPage | null {
  const mode = useFacilityMode();
  const page = facilityPageFor(path);
  return page && (mode.isOn || mode.isPending) ? page : null;
}

/** While facility pages are mounted: a server that says the mode is gone turns the cached answer off. */
export function useModeGoneWatch(orgId: string): void {
  const client = useQueryClient();
  useEffect(() => {
    setModeGoneListener(() => client.setQueryData(facilityKeys.mode(orgId), false));
    return () => setModeGoneListener(null);
  }, [client, orgId]);
}
