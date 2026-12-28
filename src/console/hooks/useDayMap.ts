import { useQuery } from "@tanstack/react-query";
import { orThrow } from "../services/call";
import { fetchDayMap, fetchVisitMapState } from "../services/dayMap";
import type { OrgError } from "../services/errors";
import type { DayMap, VisitMapState } from "../types/dayMap";

const ONCE = { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false } as const;
export const dayMapKeys = {
  state: (orgId: string) => ["pc", "org", orgId, "visit-map-state"] as const,
  map: (orgId: string, day: string, caregiverUserId: string | null) => ["pc", "org", orgId, "day-map", day, caregiverUserId] as const,
};

/** Whether this organisation may see the map at all; a server without the function answers an error and no tab is drawn. */
export const useVisitMapState = (orgId: string, isEnabled: boolean) =>
  useQuery<VisitMapState, OrgError>({ queryKey: dayMapKeys.state(orgId), queryFn: () => orThrow(fetchVisitMapState(orgId)), enabled: isEnabled, ...ONCE, staleTime: Infinity });

/**
 * The stops of a day. Every read is audited (`geo_read`), so it runs only while the map tab is open and again on
 * "Yenile"; the answer is dropped from the cache the moment the map is left (`gcTime: 0`).
 */
export const useDayMap = (orgId: string, day: string, caregiverUserId: string | null, isOpen: boolean) =>
  useQuery<DayMap | "off", OrgError>({ queryKey: dayMapKeys.map(orgId, day, caregiverUserId), queryFn: () => orThrow(fetchDayMap(orgId, day, caregiverUserId)), enabled: isOpen, ...ONCE, staleTime: Infinity, gcTime: 0 });
