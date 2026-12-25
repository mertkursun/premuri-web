/** Database-shaped rows for the screen tests. */
const MINUTE = 60_000;
export const minutesAgo = (minutes: number): string => new Date(Date.now() - minutes * MINUTE).toISOString();
export const inMinutes = (minutes: number): string => minutesAgo(-minutes);

export const overviewRow = (id: string, name: string, over: Record<string, unknown> = {}) => ({
  group_id: `g-${id}`,
  org_patient_id: `p-${id}`,
  patient_display_name: name,
  external_ref: `SE-${id}`,
  patient_status: "active",
  consent_status: "granted",
  has_access: true,
  priority: 0,
  doses_planned: 6,
  doses_given: 3,
  doses_declined: 0,
  doses_late: 0,
  last_checkin_at: minutesAgo(60),
  has_open_sos: false,
  has_active_escalation: false,
  low_stock_count: 0,
  open_visit_caregiver: null,
  next_shift_at: null,
  oldest_event_at: null,
  ...over,
});
/** A page of `console_group_overview_page`: every row carries the same cursor, null on the last page. */
export const overviewPage = (rows: readonly Record<string, unknown>[], nextCursor: Record<string, unknown> | null = null) => rows.map((row) => ({ ...row, next_cursor: nextCursor }));

export const closedRow = (id: string, name: string) =>
  overviewRow(id, name, { patient_status: "pending_consent", consent_status: "pending", has_access: false, doses_planned: null, doses_given: null, doses_declined: null, doses_late: null, last_checkin_at: null });

export const alertRow = (id: string, kind: string, name: string, over: Record<string, unknown> = {}) => ({
  id,
  org_id: "o1",
  group_id: `g-${id}`,
  kind,
  status: "open",
  occurred_at: minutesAgo(5),
  acknowledged_by: null,
  acknowledged_at: null,
  resolved_by: null,
  resolved_at: null,
  org_patients: { display_name: name, external_ref: `SE-${id}`, address_line: "Kadıköy" },
  ...over,
});

export const patientRow = (id: string, name: string, over: Record<string, unknown> = {}) => ({ id: `p-${id}`, org_id: "o1", group_id: `g-${id}`, display_name: name, external_ref: `SE-${id}`, address_line: "Kadıköy", has_geo: false, status: "active", created_at: minutesAgo(9000), ...over });
export const consentRow = (id: string, over: Record<string, unknown> = {}) => ({
  id: `c-${id}`, org_id: "o1", group_id: `g-${id}`, status: "granted", method: "in_app", subject: "patient", subject_user_id: "u-pat", subject_name_snapshot: "Hatice Yıldırım", attested_by: null, document_ref: null, signed_on: null, requested_at: minutesAgo(9000), granted_at: minutesAgo(8000), revoked_at: null, ...over,
});
export const memberRow = (id: string, role: string, over: Record<string, unknown> = {}) => ({ id: `m-${id}`, org_id: "o1", user_id: `u-${id}`, role, status: "active", joined_at: minutesAgo(90000), offboarded_at: null, ...over });
export const linkRow = (group: string, member: string, role = "caregiver") => ({ id: `${group}-${member}`, group_id: `g-${group}`, org_member_id: `m-${member}`, role, joined_at: minutesAgo(5000) });

export const detailJson = (groupId: string) => ({
  group_id: groupId,
  doses_today: [
    { medication_id: "x1", name: "Metformin", time: "13:00", status: "pending" },
    { medication_id: "x2", name: "Levotiroksin", time: "07:00", status: "given" },
    { medication_id: "x3", name: "Ramipril", time: "09:30", status: "declined" },
    { medication_id: "x4", name: "Aspirin", time: "10:00", status: "late" },
  ],
  checkins_7d: [{ date: "2026-12-23", checked_in_at: null }, { date: "2026-12-22", checked_in_at: "2026-12-22T06:12:00Z" }],
  open_alerts: [{ id: "a1", kind: "dose_late", status: "open", occurred_at: minutesAgo(30), acknowledged_at: null }],
  team: [
    { user_id: "u-selin", name: "Selin Akın", role: "admin", is_staff: true, org_member_id: "m-selin" },
    { user_id: "u-elif", name: "Elif Yıldırım", role: "viewer", is_staff: false, org_member_id: null },
  ],
  shifts: [{ id: "s1", caregiver_user_id: "u-selin", starts_at: inMinutes(600), ends_at: inMinutes(840), status: "scheduled" }],
  visits: [{ id: "v1", caregiver_name: "Selin Akın", check_in_at: minutesAgo(90), check_out_at: null, status: "open", is_offline: false, is_corrected: true, check_in_distance_m: 40, shift_id: null }],
});
