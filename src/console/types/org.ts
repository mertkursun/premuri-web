/**
 * Narrow hand-written types for the console (ENTERPRISE-PRD §6.1).
 * Temporary until `scripts/gen-console-types.sh` can run against the live schema; then the row shapes
 * below are checked against `types/database.ts` and the parsers in services/ keep validating at the boundary.
 */

export const ORG_ROLES = ["owner", "manager", "coordinator", "caregiver"] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

/** Roles that may open the console (caregivers use the mobile app). */
export const CONSOLE_ROLES = ["owner", "manager", "coordinator"] as const;
export type ConsoleRole = (typeof CONSOLE_ROLES)[number];

export type OrgMemberStatus = "active" | "offboarded";
export type OrgStatus = "active" | "grace" | "terminated";

/** One of the signed-in user's own `org_members` rows with the organization it points at. */
export interface OrgMembership {
  memberId: string;
  orgId: string;
  orgName: string;
  orgStatus: OrgStatus;
  timezone: string;
  role: OrgRole;
  status: OrgMemberStatus;
  confidentialityAckAt: string | null;
  /** A demo organisation: sample data, every write is refused with ORG_DEMO_READ_ONLY (gap plan G63). */
  isDemo: boolean;
  /** When the demo data is reset next; null = no reset planned (and always null outside a demo). */
  demoResetsAt: string | null;
  /** Object name of the logo in the `org-logos` bucket; null = no logo (gap plan G57). */
  logoPath: string | null;
}

export const isConsoleRole = (role: OrgRole): role is ConsoleRole => (CONSOLE_ROLES as readonly string[]).includes(role);

/** A membership that may use the console right now. */
export const isConsoleMembership = (m: OrgMembership): boolean =>
  m.status === "active" && m.orgStatus !== "terminated" && isConsoleRole(m.role);

/* ── Console rows (ENTERPRISE-PRD §6.1; shapes from migrations 20270110000003–…13) ── */

export const CONSENT_STATUSES = ["pending", "granted", "declined", "revoked"] as const;
export type ConsentStatus = (typeof CONSENT_STATUSES)[number];
export const CONSENT_METHODS = ["in_app", "written_attestation"] as const;
export type ConsentMethod = (typeof CONSENT_METHODS)[number];
export const CONSENT_SUBJECTS = ["patient", "legal_representative"] as const;
export type ConsentSubject = (typeof CONSENT_SUBJECTS)[number];
export const PATIENT_STATUSES = ["pending_consent", "active", "detached", "archived"] as const;
export type PatientStatus = (typeof PATIENT_STATUSES)[number];
/** The care home kinds of `20270201000008` (add-only; only an organisation in facility mode ever has such a row). */
export const FACILITY_ALERT_KINDS = ["duty_missed", "round_late", "care_gap", "care_plan_due", "return_overdue", "incident_open", "incident_family_pending", "access_exception", "witness_expired", "witness_declined", "count_mismatch"] as const;
export type FacilityAlertKind = (typeof FACILITY_ALERT_KINDS)[number];
export const ALERT_KINDS = ["sos", "checkin_missed", "visit_missed", "dose_late", "stock_low", ...FACILITY_ALERT_KINDS] as const;
export type OrgAlertKind = (typeof ALERT_KINDS)[number];
export const isFacilityAlertKind = (kind: OrgAlertKind): kind is FacilityAlertKind => (FACILITY_ALERT_KINDS as readonly string[]).includes(kind);
export const ALERT_STATUSES = ["open", "acknowledged", "resolved"] as const;
export type OrgAlertStatus = (typeof ALERT_STATUSES)[number];
export const VISIT_STATUSES = ["open", "completed", "auto_closed", "voided"] as const;
export type VisitStatus = (typeof VISIT_STATUSES)[number];
export const SHIFT_STATUSES = ["scheduled", "cancelled"] as const;
export type ShiftStatus = (typeof SHIFT_STATUSES)[number];
export const DOSE_STATUSES = ["given", "declined", "late", "pending"] as const;
export type DoseStatus = (typeof DOSE_STATUSES)[number];
/** Group roles staff can hold (`org_assign_staff`). */
export const STAFF_GROUP_ROLES = ["caregiver", "admin"] as const;
export type StaffGroupRole = (typeof STAFF_GROUP_ROLES)[number];
/** Roles of a family invite code (`org_create_family_invite`). */
export const FAMILY_ROLES = ["viewer", "caregiver", "patient"] as const;
export type FamilyRole = (typeof FAMILY_ROLES)[number];
export const GROUP_ROLES = ["admin", "caregiver", "viewer", "patient"] as const;
export type GroupRole = (typeof GROUP_ROLES)[number];
/** Roles an invite can carry (`org_member_invites.role`). */
export const INVITE_ROLES = ["caregiver", "coordinator", "manager"] as const;
export type InviteRole = (typeof INVITE_ROLES)[number];

/** One row of `console_group_overview`. Metrics are null when the console may not read the group. */
export interface GroupOverviewRow {
  groupId: string;
  orgPatientId: string;
  patientDisplayName: string;
  externalRef: string | null;
  patientStatus: PatientStatus;
  consentStatus: ConsentStatus | null;
  hasAccess: boolean;
  priority: number;
  dosesPlanned: number | null;
  dosesGiven: number | null;
  dosesDeclined: number | null;
  dosesLate: number | null;
  lastCheckinAt: string | null;
  hasOpenSos: boolean;
  hasActiveEscalation: boolean;
  lowStockCount: number;
  openVisitCaregiver: string | null;
  nextShiftAt: string | null;
  oldestEventAt: string | null;
}

export interface OrgAlert {
  id: string;
  groupId: string | null;
  patientName: string | null;
  externalRef: string | null;
  addressLine: string | null;
  kind: OrgAlertKind;
  status: OrgAlertStatus;
  occurredAt: string;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
}

export interface OrgPatient {
  id: string;
  groupId: string | null;
  displayName: string;
  externalRef: string | null;
  addressLine: string | null;
  hasGeo: boolean;
  status: PatientStatus;
  createdAt: string;
}

export interface GroupConsent {
  id: string;
  groupId: string | null;
  status: ConsentStatus;
  method: ConsentMethod;
  subject: ConsentSubject;
  subjectUserId: string | null;
  subjectName: string | null;
  attestedBy: string | null;
  documentRef: string | null;
  signedOn: string | null;
  requestedAt: string;
  grantedAt: string | null;
  revokedAt: string | null;
}

export interface GroupDose { medicationId: string; name: string; time: string; status: DoseStatus }
export interface GroupCheckinDay { date: string; checkedInAt: string | null }
export interface GroupAlert { id: string; kind: OrgAlertKind; status: OrgAlertStatus; occurredAt: string; acknowledgedAt: string | null }
export interface GroupTeamMember { userId: string; name: string | null; role: GroupRole; isStaff: boolean; orgMemberId: string | null }
export interface GroupShift { id: string; /** Null after the account was deleted. */ caregiverUserId: string | null; startsAt: string; endsAt: string; status: ShiftStatus }
export interface GroupVisit {
  id: string;
  caregiverName: string;
  checkInAt: string;
  checkOutAt: string | null;
  status: VisitStatus;
  isOffline: boolean;
  isCorrected: boolean;
  checkInDistanceM: number | null;
  shiftId: string | null;
}

/** `console_group_detail`: every call writes one `view_group` audit row. */
export interface GroupDetail {
  groupId: string;
  doses: GroupDose[];
  checkins: GroupCheckinDay[];
  openAlerts: GroupAlert[];
  team: GroupTeamMember[];
  shifts: GroupShift[];
  visits: GroupVisit[];
}

export interface StaffMember {
  memberId: string;
  userId: string;
  role: OrgRole;
  status: OrgMemberStatus;
  joinedAt: string;
  offboardedAt: string | null;
  /** Null when the server gives the console no readable name for this person. */
  name: string | null;
  /** Active staff only, and only for owners and managers. */
  email: string | null;
  lastVisitAt: string | null;
}

/** A staff row of a patient group (`care_group_members` with `org_member_id`). */
export interface StaffLink { groupId: string; memberId: string; role: StaffGroupRole; joinedAt: string | null }
/** Group and carer are null once that group left the organization or that account was deleted; the shift stays on record. */
export interface StaffShift { id: string; groupId: string | null; orgPatientId: string | null; caregiverUserId: string | null; startsAt: string; endsAt: string }
export interface StaffVisit { id: string; patientName: string | null; checkInAt: string; checkOutAt: string | null; status: VisitStatus }
export interface PendingInvite { id: string; email: string; role: InviteRole; expiresAt: string }
export interface OffboardImpact { groups: number; futureShifts: number; openVisits: number; /** Null when the person's address is not known here. */ pendingInvites: number | null }
/** A family place (no employment behind it) that a member already had; it stays until someone removes it. */
export const FAMILY_SEAT_ROLES = ["viewer", "caregiver"] as const;
export interface FamilySeat { seatId: string; memberId: string; groupId: string; patientName: string | null; role: (typeof FAMILY_SEAT_ROLES)[number]; joinedAt: string; /** This person's approval carries the organization's access. */ isConsentSubject: boolean }
export interface SeatUsage { limit: number; used: number }
/** Someone of the family who may be asked for consent (`org_consent_candidates`). */
export const CANDIDATE_ROLES = ["patient", "viewer", "caregiver"] as const;
export interface ConsentCandidate { userId: string; name: string | null; role: (typeof CANDIDATE_ROLES)[number] }
export interface InviteSummary { created: number; skippedExisting: number; skippedInvalid: number; failed: number }

/* ── Teams, areas and bulk assignment (gap plan G04–G06; migrations 20270120000001–…03) ── */

/** A named set of staff and patients. A team has no kind and derives no assignment by itself. */
export interface OrgTeam { id: string; name: string; isArchived: boolean; memberIds: string[]; patientIds: string[] }
/** "Bölge / birim" of a patient (`org_patients.area_label`): shown and filtered on; owner and manager write it through `org_set_patient_area`. */
export interface PatientArea { orgPatientId: string; groupId: string | null; areaLabel: string | null }
/** One patient of the bulk screen (`console_assign_candidates`). `caregiverCount` is null without a granted consent. */
export interface AssignCandidate {
  orgPatientId: string;
  groupId: string;
  displayName: string;
  externalRef: string | null;
  areaLabel: string | null;
  status: "pending_consent" | "active";
  hasConsent: boolean;
  caregiverCount: number | null;
  caregiverLimit: number | null;
  teamIds: string[];
}
export interface AssignCandidates { candidates: AssignCandidate[]; isTruncated: boolean }
export interface BulkPair { memberId: string; groupId: string }
/** A pair the server left alone, with its code; `limit` / `current` come with PLAN_LIMIT_CAREGIVERS only. */
export interface BulkSkip extends BulkPair { code: string; limit: number | null; current: number | null }
/** `org_bulk_assign` and `org_apply_team`. `toAssign` is filled by the dry run only. */
export interface BulkAssignResult { isDryRun: boolean; assigned: number; already: number; toAssign: BulkPair[]; skipped: BulkSkip[] }
/** `org_bulk_unassign`. In a dry run the numbers say what would happen. */
export interface BulkUnassignResult { isDryRun: boolean; removed: number; notAssigned: number; shiftsCancelled: number; skipped: BulkSkip[] }

/* ── Shifts, visits, reports, usage, audit, settings (E37–E42; migrations 20270110000006–…13) ── */

/** `caregiverName` is the name at the time of planning; `orgPatientId` outlives the group. */
export interface OrgShift extends StaffShift { caregiverName: string | null; note: string | null }
/** A shift that can still be planned with: both the group and the account exist. */
export type LiveShift = OrgShift & { groupId: string; caregiverUserId: string };
export const isLiveShift = (shift: OrgShift): shift is LiveShift => shift.groupId !== null && shift.caregiverUserId !== null;
/** The columns a console user may write on `org_shifts`. */
export interface ShiftInput { groupId: string; caregiverUserId: string; startsAt: string; endsAt: string; note: string | null }

export const LOCATION_STATUSES = ["not_requested", "ok", "unavailable"] as const;
export type LocationStatus = (typeof LOCATION_STATUSES)[number];
export interface OrgVisit {
  id: string;
  groupId: string | null;
  patientName: string | null;
  caregiverUserId: string | null;
  caregiverName: string;
  shiftId: string | null;
  checkInAt: string;
  checkOutAt: string | null;
  /** When the row reached the server; a correction may go back 7 days from here. */
  createdAt: string | null;
  status: VisitStatus;
  isOffline: boolean;
  isCorrected: boolean;
  distanceInM: number | null;
  distanceOutM: number | null;
  locationIn: LocationStatus;
  locationOut: LocationStatus;
}
export interface VisitCorrection { id: string; visitId: string; correctedBy: string | null; reason: string; correctedAt: string; oldIn: string | null; oldOut: string | null }
/** `org_correct_visit(p_patch)`: only the keys that change. */
export interface VisitPatch { check_in_at?: string; check_out_at?: string; status?: "completed" | "voided" }

/** One patient month, counted by the server (`console_report_data`, `console_org_summary`). */
export interface MonthReport {
  groupId: string;
  patientName: string;
  externalRef: string | null;
  dosesPlanned: number;
  dosesGiven: number;
  dosesDeclined: number;
  dosesMissed: number;
  checkinDays: number;
  sosCount: number;
  escalationCount: number;
  visitCount: number;
  visitMinutes: number;
  shiftsPlanned: number;
  shiftsWithVisit: number;
}

/** `net` = registered people × `patientUnit`; `total` = net + VAT. */
export interface UsageMonth { month: string; patientMonths: number; currency: string; patientUnit: number; net: number; vatRate: number; vat: number; total: number }
export interface OrgContract { planCode: string; startsOn: string; endsOn: string | null }

/**
 * Care home (20270201000008, CARE-HOME-API §9): the CHECK list names them all at once; the second block is written by
 * no path yet. Add-only, after the older actions.
 */
export const FACILITY_AUDIT_ACTIONS = [
  "facility_create", "unit_change", "bed_change", "unit_staff_assign", "unit_staff_remove", "capability_change", "unit_shift_write",
  "duty_start", "duty_end", "duty_auto_close", "unit_open_mobile", "break_glass_open", "resident_admit", "resident_move", "family_view_change", "facility_membership_drift",
  "round_view", "order_write", "order_verify", "dose_exception", "witness_confirm", "controlled_count", "handover_ack", "assessment_write", "care_plan_approve", "care_log_void",
  "incident_open", "incident_review", "incident_close", "incident_family_notify", "resident_absence", "resident_discharge", "resident_death", "resident_file_view",
  "booking_decide", "request_answer", "announcement_publish", "belonging_move", "inspection_export", "dose_void", "dose_conflict_resolve", "witness_decline", "seen_mark_console",
  /* Gaps plan 2 (20270201000032). */
  "care_plan_write", "visitor_log", "visit_task_write",
  /* Gaps plan 2B (20270201000040). */
  "geo_read",
] as const;
export const AUDIT_ACTIONS = [
  "view_dashboard", "view_group", "view_alert", "export_pdf", "export_csv", "ack_alert", "resolve_alert", "group_open_mobile", "patient_create", "patient_update",
  "consent_request", "consent_grant", "consent_decline", "consent_attest",
  "consent_revoke", "group_detach", "group_archive", "family_invite", "family_seat_remove", "family_person_remove", "group_purge", "staff_invite", "staff_invite_cancel", "staff_join", "staff_assign", "staff_unassign", "staff_role_change", "staff_offboard",
  "shift_change", "visit_correct", "settings_change", "audit_export", "owner_missing", "owner_appoint",
  "view_mobile", "staff_step_enroll", "staff_step_reset", "staff_step_confirm", "staff_console_step_reset",
  /* Gap plan (20270120000001): the CHECK list names them all at once, before the screens that write them. */
  "team_change", "staff_bulk_assign", "staff_bulk_unassign", "patient_import", "staff_load_read",
  "notify_rules_change", "on_call_change", "contacts_read", "emergency_line_change", "org_logo_change",
  "ai_use",
  ...FACILITY_AUDIT_ACTIONS,
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export const isFacilityAuditAction = (action: AuditAction): boolean => (FACILITY_AUDIT_ACTIONS as readonly string[]).includes(action);
export interface AuditEntry {
  id: number;
  actorUserId: string | null;
  actorRole: string;
  /** Null for an action this console version does not know; `rawAction` then carries the server's word. */
  action: AuditAction | null;
  rawAction: string;
  orgPatientId: string | null;
  occurredAt: string;
  detail: Readonly<Record<string, string>>;
}
export interface ChainResult { isOk: boolean; checked: number; firstBadId: number | null }

export const LOCATION_MODES = ["off", "distance"] as const;
export type LocationMode = (typeof LOCATION_MODES)[number];
export interface OrgSettings {
  name: string;
  legalName: string;
  timezone: string;
  controllerEmail: string | null;
  locationMode: LocationMode;
  isAiEnabled: boolean;
  dpaVersion: string | null;
  dpaAcceptedAt: string | null;
  dpaAcceptedBy: string | null;
}
/** Owner-writable columns of `organizations`. */
export interface OrgSettingsPatch { name?: string; legal_name?: string; timezone?: string; controller_contact_email?: string; visit_location_mode?: LocationMode; ai_enabled?: boolean; dpa_version?: string }
export const RETENTION_KEYS = ["visit_retention_months", "shift_retention_months", "alert_retention_months", "audit_retention_months", "consent_retention_months", "usage_retention_months", "invite_retention_days", "terminated_purge_days"] as const;
export type RetentionKey = (typeof RETENTION_KEYS)[number];
export interface OrgPolicy { dpaVersion: string; retention: Readonly<Partial<Record<RetentionKey, number>>> }

/* ── Emergency line, contacts, work phone (gap plan G11, G29; `20270120000006`, `…08`) ── */

/** `console_emergency_lines`: `teamId` null = every group. `groupCount` = the groups the line shows in today. */
export interface EmergencyLine { lineId: string; label: string; phone: string; teamId: string | null; isActive: boolean; createdAt: string; groupCount: number }
export const LINE_SAVE_STATUSES = ["created", "saved", "closed", "opened"] as const;
export type LineSaveStatus = (typeof LINE_SAVE_STATUSES)[number];
/** A contact the organization itself added to the group. A contact of the family never reaches the console. */
export interface GroupContact { id: string; name: string | null; relationship: string | null; phone: string | null; isLinked: boolean }
/** `console_group_contacts`: the line this group sees and the contacts the organization added (`…21`); empty today. */
export interface GroupContacts { line: { label: string; phone: string } | null; contacts: GroupContact[] }
/** `org_staff_work_phones`: owner and manager only. */
export interface WorkPhone { memberId: string; workPhone: string }
