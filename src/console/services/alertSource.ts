import type { OrgAlertKind } from "../types/org";
import { isRow, run, str } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/**
 * What an alert came from, for the kinds that have a record of their own to open (CARE-HOME-API §13.15). One row,
 * read apart from the alert list (its columns are fixed) and only when such an alert is opened; the same row
 * policies as the list. `incident_*`: the incident's id; `care_gap`: `<unit id>:<day>`; `care_plan_due`: the unit.
 */
export const SOURCE_ALERT_KINDS = ["incident_open", "incident_family_pending", "care_gap", "care_plan_due"] as const satisfies readonly OrgAlertKind[];
export type SourceAlertKind = (typeof SOURCE_ALERT_KINDS)[number];
export const isSourceAlertKind = (kind: OrgAlertKind): kind is SourceAlertKind => (SOURCE_ALERT_KINDS as readonly string[]).includes(kind);

export interface AlertSource { sourceId: string | null; unitId: string | null }
export const parseAlertSource = (data: unknown): AlertSource | null => {
  const row = Array.isArray(data) ? data[0] : null;
  return isRow(row) ? { sourceId: str(row.source_id), unitId: str(row.unit_id) } : null;
};
export const fetchAlertSource = (alertId: string): Promise<OrgResult<AlertSource>> =>
  run(() => getSupabase().from("org_alerts").select("id, source_id, unit_id").eq("id", alertId), parseAlertSource);
