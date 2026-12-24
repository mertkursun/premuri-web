import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { arrivals } from "../lib/alertsModel";
import { goTo } from "../routes/location";
import { PATHS, withQuery } from "../routes/paths";
import type { OrgAlert } from "../types/org";

export type NotifyPermission = NotificationPermission | "unsupported";
const read = (): NotifyPermission => (typeof Notification === "undefined" ? "unsupported" : Notification.permission);

/** The permission and the only place that asks for it: call `request` from a click handler. */
export function useNotifyPermission(): { permission: NotifyPermission; request: () => Promise<void> } {
  const [permission, setPermission] = useState<NotifyPermission>(read);
  const request = useCallback(async () => {
    if (typeof Notification === "undefined") return;
    setPermission(await Notification.requestPermission());
  }, []);
  return { permission, request };
}

/**
 * A silent browser notification for each SOS that arrives while the tab is open. It names no patient: a notification
 * can appear on a locked or shared screen.
 */
export function useSosNotifications(alerts: readonly OrgAlert[] | undefined): void {
  const { t } = useTranslation("console");
  const seen = useRef<ReadonlySet<string> | null>(null);
  useEffect(() => {
    if (!alerts) return;
    const fresh = arrivals(seen.current, alerts).filter((alert) => alert.kind === "sos");
    seen.current = new Set([...(seen.current ?? []), ...alerts.map((alert) => alert.id)]);
    if (read() !== "granted") return;
    fresh.forEach((alert) => {
      const notification = new Notification(t("alerts.notifyTitle"), { body: t("alerts.notifyBody"), tag: alert.id, silent: true });
      notification.onclick = () => {
        window.focus();
        goTo(withQuery(PATHS.alerts, { id: alert.id }));
        notification.close();
      };
    });
  }, [alerts, t]);
}
