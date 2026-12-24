import type { MonthReport } from "../types/org";
import { isRow, list, numeric, run, str, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

export type ReportFormat = "pdf" | "csv";

/** A missing count would be a wrong report, so such a row is refused instead of being shown as zero. */
export function parseMonthReport(r: Row): MonthReport | null {
  const groupId = str(r.group_id);
  const patientName = str(r.patient_display_name);
  const counts = {
    dosesPlanned: numeric(r.doses_planned),
    dosesGiven: numeric(r.doses_given),
    dosesDeclined: numeric(r.doses_declined),
    dosesMissed: numeric(r.doses_missed_estimated),
    checkinDays: numeric(r.checkin_days),
    sosCount: numeric(r.sos_count),
    escalationCount: numeric(r.escalation_count),
    visitCount: numeric(r.visit_count),
    visitMinutes: numeric(r.visit_minutes),
    shiftsPlanned: numeric(r.shifts_planned),
    shiftsWithVisit: numeric(r.shifts_with_visit),
  };
  if (!groupId || !patientName || Object.values(counts).some((value) => value === null)) return null;
  return { groupId, patientName, externalRef: str(r.external_ref), ...(counts as { [K in keyof typeof counts]: number }) };
}

/** Every call writes one `export_pdf` / `export_csv` audit row: call it from a click only, never from a query. `month` = first day. */
export const fetchPatientMonth = (groupId: string, month: string, format: ReportFormat): Promise<OrgResult<MonthReport>> =>
  run(() => getSupabase().rpc("console_report_data", { p_group_id: groupId, p_month: month, p_format: format }), (data) => (isRow(data) ? parseMonthReport(data) : null));

export const fetchOrgMonth = (orgId: string, month: string, format: ReportFormat): Promise<OrgResult<MonthReport[]>> =>
  run(
    () => getSupabase().rpc("console_org_summary", { p_org_id: orgId, p_month: month, p_format: format }),
    (data) => {
      const rows = isRow(data) && Array.isArray(data.rows) ? data.rows : null;
      const parsed = list(rows, parseMonthReport);
      return rows && parsed.length === rows.length ? parsed : null;
    },
  );
