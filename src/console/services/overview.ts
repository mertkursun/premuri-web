import { CONSENT_STATUSES, PATIENT_STATUSES, type GroupOverviewRow } from "../types/org";
import { list, num, oneOf, run, str, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/** The RPC's own ceiling; each page writes one `view_dashboard` audit row. */
export const OVERVIEW_PAGE = 500;
export const OVERVIEW_MAX_PAGES = 4;

export interface GroupOverview {
  rows: GroupOverviewRow[];
  /** True when the organization has more groups than the console reads. */
  isCapped: boolean;
}

export function parseOverviewRow(r: Row): GroupOverviewRow | null {
  const groupId = str(r.group_id);
  const orgPatientId = str(r.org_patient_id);
  const patientDisplayName = str(r.patient_display_name);
  const patientStatus = oneOf(PATIENT_STATUSES, r.patient_status);
  if (!groupId || !orgPatientId || !patientDisplayName || !patientStatus) return null;
  return {
    groupId,
    orgPatientId,
    patientDisplayName,
    patientStatus,
    externalRef: str(r.external_ref),
    consentStatus: oneOf(CONSENT_STATUSES, r.consent_status),
    hasAccess: r.has_access === true,
    priority: num(r.priority) ?? 0,
    dosesPlanned: num(r.doses_planned),
    dosesGiven: num(r.doses_given),
    dosesDeclined: num(r.doses_declined),
    dosesLate: num(r.doses_late),
    lastCheckinAt: str(r.last_checkin_at),
    hasOpenSos: r.has_open_sos === true,
    hasActiveEscalation: r.has_active_escalation === true,
    lowStockCount: num(r.low_stock_count) ?? 0,
    openVisitCaregiver: str(r.open_visit_caregiver),
    nextShiftAt: str(r.next_shift_at),
    oldestEventAt: str(r.oldest_event_at),
  };
}

/** Every group of the organization in the server's priority order. A row that moves between two pages is kept once. */
export async function fetchGroupOverview(orgId: string): Promise<OrgResult<GroupOverview>> {
  const byGroup = new Map<string, GroupOverviewRow>();
  for (let page = 0; page < OVERVIEW_MAX_PAGES; page += 1) {
    const result = await run(
      () => getSupabase().rpc("console_group_overview", { p_org_id: orgId, p_limit: OVERVIEW_PAGE, p_offset: page * OVERVIEW_PAGE }),
      (data) => (Array.isArray(data) ? { size: data.length, rows: list(data, parseOverviewRow) } : null),
    );
    if (!result.ok) return result;
    result.data.rows.forEach((row) => byGroup.set(row.groupId, byGroup.get(row.groupId) ?? row));
    if (result.data.size < OVERVIEW_PAGE) return { ok: true, data: { rows: [...byGroup.values()], isCapped: false } };
  }
  return { ok: true, data: { rows: [...byGroup.values()], isCapped: true } };
}
