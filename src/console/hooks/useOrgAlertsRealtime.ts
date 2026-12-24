import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { arrivals } from "../lib/alertsModel";
import { fetchLiveAlerts, subscribeToAlerts } from "../services/alerts";
import { orThrow } from "../services/call";
import type { OrgError } from "../services/errors";
import type { OrgAlert } from "../types/org";
import type { LiveAlerts, LiveState } from "./liveContext";
import { keys } from "./queryKeys";

export const REFRESH_MS = 60_000;
export const LOST_AFTER_MS = 30_000;
/** One SOS can write several rows; the reads behind them run once. */
const BURST_MS = 400;

const idsOf = (alerts: readonly OrgAlert[]): ReadonlySet<string> => new Set(alerts.map((alert) => alert.id));

/**
 * One Realtime channel per tab for the chosen organization (E32). Every event, and every rejoin after a break, reads the
 * alert table again: that query is the backfill, so whatever happened while the socket was down is never missing.
 */
export function useOrgAlertsRealtime(orgId: string): LiveAlerts {
  const client = useQueryClient();
  const [state, setState] = useState<LiveState>("connecting");
  const [recovered, setRecovered] = useState<number | null>(null);
  const query = useQuery<OrgAlert[], OrgError>({
    queryKey: keys.liveAlerts(orgId),
    queryFn: () => orThrow(fetchLiveAlerts(orgId)),
    refetchInterval: REFRESH_MS,
    refetchIntervalInBackground: true,
  });
  const wasDropped = useRef(false);

  useEffect(() => {
    let burst: number | undefined;
    let lost: number | undefined;
    const refresh = () => {
      window.clearTimeout(burst);
      burst = window.setTimeout(() => {
        void client.invalidateQueries({ queryKey: keys.alerts(orgId) });
        void client.invalidateQueries({ queryKey: keys.overview(orgId) });
      }, BURST_MS);
    };
    const backfill = async () => {
      const before = client.getQueryData<OrgAlert[]>(keys.liveAlerts(orgId));
      await client.invalidateQueries({ queryKey: keys.alerts(orgId) });
      void client.invalidateQueries({ queryKey: keys.overview(orgId) });
      const after = client.getQueryData<OrgAlert[]>(keys.liveAlerts(orgId)) ?? [];
      setRecovered(before ? arrivals(idsOf(before), after).length : 0);
    };
    const unsubscribe = subscribeToAlerts(orgId, {
      onChange: refresh,
      onState: (next) => {
        if (next === "closed") return;
        if (next === "joined") {
          window.clearTimeout(lost);
          lost = undefined;
          setState("live");
          if (wasDropped.current) void backfill();
          /* First join: whatever was written between the first read and now. */
          else void client.invalidateQueries({ queryKey: keys.alerts(orgId) });
          wasDropped.current = false;
          return;
        }
        wasDropped.current = true;
        setState((current) => (current === "lost" ? current : "reconnecting"));
        lost ??= window.setTimeout(() => setState("lost"), LOST_AFTER_MS);
      },
    });
    return () => {
      window.clearTimeout(burst);
      window.clearTimeout(lost);
      unsubscribe();
    };
  }, [client, orgId]);

  const { data, error, refetch } = query;
  const reload = useCallback(() => void refetch(), [refetch]);
  const dismissRecovered = useCallback(() => setRecovered(null), []);
  return useMemo(() => ({ state, alerts: data, error, refetch: reload, recovered, dismissRecovered }), [state, data, error, reload, recovered, dismissRecovered]);
}
