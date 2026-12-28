import { ALERT_KINDS, type OrgAlert, type OrgAlertKind, type OrgAlertStatus } from "../types/org";

/** Pure rules of the live alert feed (DESIGN-CONSOLE §8.5). */
/**
 * The server's order of the list (`org_alert_priority`, 20270201000008); the five home care kinds keep the order they
 * always had (sos, check-in, visit, dose, stock). The console reads no severity: an incident counts as an ordinary one.
 */
export const ALERT_PRIORITY: Record<OrgAlertKind, number> = {
  sos: 100, checkin_missed: 80, visit_missed: 60, round_late: 60, duty_missed: 55, count_mismatch: 50, witness_declined: 50, access_exception: 45, witness_expired: 45, incident_open: 45,
  care_gap: 40, dose_late: 40, return_overdue: 35, incident_family_pending: 30, care_plan_due: 20, stock_low: 20,
};
/** Equal priorities fall back to the order of the list, so two kinds never swap places between renders. */
const rank = (kind: OrgAlertKind): number => -ALERT_PRIORITY[kind] * ALERT_KINDS.length + ALERT_KINDS.indexOf(kind);

/** Highest priority first; inside one kind the alert that has waited longest comes first (same order as the panel). */
export const byPriority = (a: OrgAlert, b: OrgAlert): number => rank(a.kind) - rank(b.kind) || a.occurredAt.localeCompare(b.occurredAt);

export const countByStatus = (alerts: readonly OrgAlert[], status: OrgAlertStatus): number => alerts.filter((alert) => alert.status === status).length;

export interface FeedView { status: OrgAlertStatus; kind: OrgAlertKind | null }

/** What the list shows: `known` ids only, so an arriving alert never moves the row under the pointer. */
export function visibleAlerts(alerts: readonly OrgAlert[], view: FeedView, known: ReadonlySet<string>): OrgAlert[] {
  const wanted = alerts.filter((alert) => alert.status === view.status && (view.kind === null || alert.kind === view.kind) && (alert.status !== "open" || known.has(alert.id)));
  return view.status === "resolved" ? wanted : wanted.sort(byPriority);
}

/** A briefing line counts open and acknowledged alerts, and the server names them. */
export const alertsIn = (alerts: readonly OrgAlert[], ids: ReadonlySet<string>): OrgAlert[] => alerts.filter((alert) => alert.status !== "resolved" && ids.has(alert.id)).sort(byPriority);

export const unseenAlerts = (alerts: readonly OrgAlert[], known: ReadonlySet<string>): OrgAlert[] => alerts.filter((alert) => alert.status === "open" && !known.has(alert.id));

/** Alerts that were not in the previous snapshot. `previous === null` is the first load: nothing counts as new. */
export function arrivals(previous: ReadonlySet<string> | null, alerts: readonly OrgAlert[]): OrgAlert[] {
  return previous === null ? [] : alerts.filter((alert) => alert.status === "open" && !previous.has(alert.id));
}

export type AlertAction = "acknowledge" | "resolve";
/** The one action a row offers; a resolved alert has none. */
export const nextAction = (alert: OrgAlert): AlertAction | null => (alert.status === "open" ? "acknowledge" : alert.status === "acknowledged" ? "resolve" : null);
