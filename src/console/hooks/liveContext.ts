import { createContext, useContext } from "react";
import type { OrgError } from "../services/errors";
import type { OrgAlert } from "../types/org";

/** `connecting`: first join · `live` · `reconnecting`: under 30 s · `lost`: longer, the 60 s refresh carries the page. */
export type LiveState = "connecting" | "live" | "reconnecting" | "lost";

export interface LiveAlerts {
  state: LiveState;
  /** Open and acknowledged alerts; undefined until the first answer. */
  alerts: OrgAlert[] | undefined;
  error: OrgError | null;
  refetch: () => void;
  /** Alerts found by the query that ran after the last reconnect; null when there is nothing to tell. */
  recovered: number | null;
  dismissRecovered: () => void;
}

export const NO_LIVE_ALERTS: LiveAlerts = { state: "connecting", alerts: undefined, error: null, refetch: () => undefined, recovered: null, dismissRecovered: () => undefined };
export const LiveAlertsContext = createContext<LiveAlerts>(NO_LIVE_ALERTS);
export const useLiveAlerts = (): LiveAlerts => useContext(LiveAlertsContext);
