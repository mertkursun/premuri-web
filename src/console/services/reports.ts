import { STATEMENT_VISIT_STATUSES, type ServiceStatement, type StatementRow, type StatementVisit } from "../types/homeGaps2";
import type { MonthReport } from "../types/org";
import { isRow, list, num, numeric, oneOf, run, str, strict, type Row } from "./call";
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

/* ---- Monthly service statement (CARE-HOME-API §12.9) ---- */
function parseStatementVisit(r: Row): StatementVisit | null {
  const visitId = str(r.visit_id);
  const day = str(r.day);
  const checkInAt = str(r.check_in_at);
  const minutes = num(r.minutes);
  const status = oneOf(STATEMENT_VISIT_STATUSES, r.status);
  return visitId && day && checkInAt && minutes !== null && status ? { visitId, day, checkInAt, minutes, status, checkOutAt: str(r.check_out_at), caregiverName: str(r.caregiver_name), isCorrected: r.is_corrected === true } : null;
}
function parseStatementRow(r: Row): StatementRow | null {
  const orgPatientId = str(r.org_patient_id);
  const patientName = str(r.patient_display_name);
  const [visitCount, visitMinutes, autoClosedCount, correctedCount] = [r.visit_count, r.visit_minutes, r.auto_closed_count, r.corrected_count].map(num);
  const visits = strict(r.visits, parseStatementVisit);
  if (!orgPatientId || !patientName || visitCount == null || visitMinutes == null || autoClosedCount == null || correctedCount == null || !visits) return null;
  return { orgPatientId, patientName, visitCount, visitMinutes, autoClosedCount, correctedCount, visits, groupId: str(r.group_id), externalRef: str(r.external_ref) };
}
/** A statement is given to third parties: one missing number refuses the whole answer, nothing is read as zero. */
export function parseServiceStatement(data: unknown): ServiceStatement | null {
  if (!isRow(data) || !isRow(data.totals)) return null;
  const month = str(data.month);
  const generatedAt = str(data.generated_at);
  const [patients, visitCount, visitMinutes, autoClosedCount] = [data.totals.patients, data.totals.visit_count, data.totals.visit_minutes, data.totals.auto_closed_count].map(num);
  const rows = strict(data.rows, parseStatementRow);
  if (!month || !generatedAt || patients == null || visitCount == null || visitMinutes == null || autoClosedCount == null || !rows) return null;
  return { month, generatedAt, rows, timeZone: str(data.timezone) ?? "UTC", isTruncated: data.is_truncated === true, totals: { patients, visitCount, visitMinutes, autoClosedCount } };
}
/** Owner and manager. Every call writes one export audit row: from a click only. `groupId` null = every patient. */
export const fetchServiceStatement = (orgId: string, month: string, format: ReportFormat, groupId: string | null): Promise<OrgResult<ServiceStatement>> =>
  run(() => getSupabase().rpc("console_service_statement", { p_org_id: orgId, p_month: month, p_format: format, p_group_id: groupId }), parseServiceStatement);
