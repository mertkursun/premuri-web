import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import type { AlertAction } from "../lib/alertsModel";
import { acknowledgeAlert, resolveAlert } from "../services/alerts";
import { isDemoRefusal } from "../services/errors";
import type { OrgAlert } from "../types/org";
import { keys } from "./queryKeys";

const CALL = { acknowledge: acknowledgeAlert, resolve: resolveAlert } as const;
const FAILED_KEY = "alerts.failed";
/** NOT_FOUND: the alert is gone, or (a unit alert, 20270201000016) outside this coordinator's units. */
const GONE_KEY = "errors.org.NOT_FOUND";

export interface AlertActions {
  pendingId: string | null;
  /** The alert whose last action failed; the message stands in its row. */
  failedId: string | null;
  /** The text of that failure: "no longer there" when the server answered NOT_FOUND, "nothing is saved" in a demo organization, the plain retry line otherwise. */
  failedKey: string;
  act: (alertId: string, action: AlertAction) => Promise<boolean>;
}

/** "I'm on it" / "Resolved". The row changes only after the server has answered, with the status the server reports. */
export function useAlertActions(orgId: string, userId: string | null): AlertActions {
  const client = useQueryClient();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);
  const [failedKey, setFailedKey] = useState<string>(FAILED_KEY);
  const act = useCallback(
    async (alertId: string, action: AlertAction) => {
      setPendingId(alertId);
      setFailedId(null);
      const result = await CALL[action](alertId);
      setPendingId(null);
      if (!result.ok) {
        const isGone = result.error.code === "NOT_FOUND";
        setFailedKey(isGone ? GONE_KEY : isDemoRefusal(result.error) ? result.error.messageKey : FAILED_KEY);
        setFailedId(alertId);
        /* The list on screen is older than the server's answer: read it again. */
        if (isGone) void client.invalidateQueries({ queryKey: keys.liveAlerts(orgId) });
        return false;
      }
      const at = new Date().toISOString();
      client.setQueryData<OrgAlert[]>(keys.liveAlerts(orgId), (current) =>
        current?.map((alert) =>
          alert.id === alertId ? { ...alert, status: result.data, acknowledgedBy: alert.acknowledgedBy ?? userId, acknowledgedAt: alert.acknowledgedAt ?? at } : alert,
        ),
      );
      void client.invalidateQueries({ queryKey: keys.alerts(orgId) });
      void client.invalidateQueries({ queryKey: keys.overview(orgId) });
      return true;
    },
    [client, orgId, userId],
  );
  return { pendingId, failedId, failedKey, act };
}
