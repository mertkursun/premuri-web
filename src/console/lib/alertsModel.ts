import { ALERT_KINDS, type OrgAlert, type OrgAlertKind, type OrgAlertStatus } from "../types/org";

/** Pure rules of the live alert feed (DESIGN-CONSOLE §8.5). */
const rank = (kind: OrgAlertKind): number => ALERT_KINDS.indexOf(kind);

/** Highest priority first; inside one kind the alert that has waited longest comes first (same order as the panel). */
export const byPriority = (a: OrgAlert, b: OrgAlert): number => rank(a.kind) - rank(b.kind) || a.occurredAt.localeCompare(b.occurredAt);

export const countByStatus = (alerts: readonly OrgAlert[], status: OrgAlertStatus): number => alerts.filter((alert) => alert.status === status).length;

export interface FeedView { status: OrgAlertStatus; kind: OrgAlertKind | null }

/** What the list shows: `known` ids only, so an arriving alert never moves the row under the pointer. */
export function visibleAlerts(alerts: readonly OrgAlert[], view: FeedView, known: ReadonlySet<string>): OrgAlert[] {
  const wanted = alerts.filter((alert) => alert.status === view.status && (view.kind === null || alert.kind === view.kind) && (alert.status !== "open" || known.has(alert.id)));
  return view.status === "resolved" ? wanted : wanted.sort(byPriority);
}

export const unseenAlerts = (alerts: readonly OrgAlert[], known: ReadonlySet<string>): OrgAlert[] => alerts.filter((alert) => alert.status === "open" && !known.has(alert.id));

/** Alerts that were not in the previous snapshot. `previous === null` is the first load: nothing counts as new. */
export function arrivals(previous: ReadonlySet<string> | null, alerts: readonly OrgAlert[]): OrgAlert[] {
  return previous === null ? [] : alerts.filter((alert) => alert.status === "open" && !previous.has(alert.id));
}

export type AlertAction = "acknowledge" | "resolve";
/** The one action a row offers; a resolved alert has none. */
export const nextAction = (alert: OrgAlert): AlertAction | null => (alert.status === "open" ? "acknowledge" : alert.status === "acknowledged" ? "resolve" : null);
