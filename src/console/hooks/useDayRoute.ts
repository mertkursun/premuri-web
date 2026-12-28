import { useQuery } from "@tanstack/react-query";
import { orThrow } from "../services/call";
import { fetchDayRoute } from "../services/dayRoute";
import type { OrgError } from "../services/errors";
import type { DayRoute } from "../types/homeGaps2";
import { keys } from "./queryKeys";

/** The route of a day; asked once per day and carer, refreshed with the button. */
export const useDayRoute = (orgId: string, day: string, caregiverUserId: string | null) =>
  useQuery<DayRoute, OrgError>({ queryKey: keys.dayRoute(orgId, day, caregiverUserId), queryFn: () => orThrow(fetchDayRoute(orgId, day, caregiverUserId)), retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false, staleTime: Infinity });
