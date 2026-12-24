import { useQuery } from "@tanstack/react-query";
import { orThrow } from "../services/call";
import type { OrgError } from "../services/errors";
import { fetchGroupOverview, type GroupOverview } from "../services/overview";
import { keys } from "./queryKeys";
import { REFRESH_MS } from "./useOrgAlertsRealtime";

/** The panel's rows: every 60 s, and at once when an alert changes (useOrgAlertsRealtime invalidates this key). */
export const useGroupOverview = (orgId: string) =>
  useQuery<GroupOverview, OrgError>({ queryKey: keys.overview(orgId), queryFn: () => orThrow(fetchGroupOverview(orgId)), refetchInterval: REFRESH_MS });
