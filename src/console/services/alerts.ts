import { ALERT_KINDS, ALERT_STATUSES, type OrgAlert, type OrgAlertStatus } from "../types/org";
import { embedded, oneOf, run, runPaged, str, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

const COLUMNS =
  "id, group_id, kind, status, occurred_at, acknowledged_by, acknowledged_at, resolved_by, resolved_at, org_patients(display_name, external_ref, address_line)";

export function parseAlert(r: Row): OrgAlert | null {
  const id = str(r.id);
  const kind = oneOf(ALERT_KINDS, r.kind);
  const status = oneOf(ALERT_STATUSES, r.status);
  const occurredAt = str(r.occurred_at);
  if (!id || !kind || !status || !occurredAt) return null;
  const patient = embedded(r.org_patients);
  return {
    id,
    kind,
    status,
    occurredAt,
    groupId: str(r.group_id),
    patientName: str(patient?.display_name),
    externalRef: str(patient?.external_ref),
    addressLine: str(patient?.address_line),
    acknowledgedBy: str(r.acknowledged_by),
    acknowledgedAt: str(r.acknowledged_at),
    resolvedBy: str(r.resolved_by),
    resolvedAt: str(r.resolved_at),
  };
}

/** Every alert that is not resolved (open and acknowledged). */
export const fetchLiveAlerts = (orgId: string): Promise<OrgResult<OrgAlert[]>> =>
  runPaged(
    (from, to) => getSupabase().from("org_alerts").select(COLUMNS).eq("org_id", orgId).neq("status", "resolved").order("occurred_at", { ascending: false }).order("id").range(from, to),
    parseAlert,
  );

export const fetchResolvedAlerts = (orgId: string, sinceIso: string): Promise<OrgResult<OrgAlert[]>> =>
  runPaged(
    (from, to) => getSupabase().from("org_alerts").select(COLUMNS).eq("org_id", orgId).eq("status", "resolved").gte("resolved_at", sinceIso).order("resolved_at", { ascending: false }).order("id").range(from, to),
    parseAlert,
  );

const parseStatus = (data: unknown): OrgAlertStatus | null => oneOf(ALERT_STATUSES, data);

/** Both RPCs answer with the alert's status after the call (it may already have been handled by a colleague). */
export const acknowledgeAlert = (alertId: string): Promise<OrgResult<OrgAlertStatus>> =>
  run(() => getSupabase().rpc("acknowledge_org_alert", { p_alert_id: alertId }), parseStatus);
export const resolveAlert = (alertId: string): Promise<OrgResult<OrgAlertStatus>> =>
  run(() => getSupabase().rpc("resolve_org_alert", { p_alert_id: alertId }), parseStatus);

export type ChannelState = "joined" | "dropped" | "closed";

/**
 * Realtime changes of this organization's alerts. The payload is only a signal: the reader queries the table again, so a
 * missed or reordered event can never leave a wrong list. Returns the unsubscribe function.
 */
export function subscribeToAlerts(orgId: string, handlers: { onChange: () => void; onState: (state: ChannelState) => void }): () => void {
  const client = getSupabase();
  const channel = client
    .channel(`pc-alerts:${orgId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "org_alerts", filter: `org_id=eq.${orgId}` }, () => handlers.onChange())
    .subscribe((status) => {
      if (status === "SUBSCRIBED") handlers.onState("joined");
      else handlers.onState(status === "CLOSED" ? "closed" : "dropped");
    });
  return () => void client.removeChannel(channel);
}
