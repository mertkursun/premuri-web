import type { AuditAction } from "../types/org";

/** Kinds of audit actions, for the icon beside the sentence (DESIGN-CONSOLE §8.15). */
export type AuditKind = "view" | "export" | "alert" | "consent" | "people" | "change";

const KINDS: Record<AuditAction, AuditKind> = {
  view_dashboard: "view", view_group: "view", view_alert: "view", group_open_mobile: "view", view_mobile: "view",
  export_pdf: "export", export_csv: "export", audit_export: "export",
  ack_alert: "alert", resolve_alert: "alert",
  consent_request: "consent", consent_grant: "consent", consent_decline: "consent", consent_attest: "consent", consent_revoke: "consent",
  staff_step_enroll: "people", staff_step_reset: "people", staff_step_confirm: "people", staff_console_step_reset: "people",
  owner_missing: "people", owner_appoint: "people", family_invite: "people", family_seat_remove: "people", family_person_remove: "people", group_purge: "change", staff_invite: "people", staff_invite_cancel: "people", staff_join: "people", staff_assign: "people", staff_unassign: "people", staff_role_change: "people", staff_offboard: "people",
  patient_create: "change", patient_update: "change", group_detach: "change", group_archive: "change", shift_change: "change", visit_correct: "change", settings_change: "change",
  team_change: "people", staff_bulk_assign: "people", staff_bulk_unassign: "people", on_call_change: "people",
  staff_load_read: "view", contacts_read: "view",
  patient_import: "change", notify_rules_change: "change", emergency_line_change: "change", org_logo_change: "change",
  ai_use: "change",
  /* Care home (20270201000008). */
  facility_create: "change", unit_change: "change", bed_change: "change", unit_shift_write: "change", resident_admit: "change", resident_move: "change", family_view_change: "change", facility_membership_drift: "change",
  unit_staff_assign: "people", unit_staff_remove: "people", capability_change: "people", duty_start: "people", duty_end: "people", duty_auto_close: "people",
  unit_open_mobile: "view", break_glass_open: "view", round_view: "view", resident_file_view: "view", inspection_export: "export",
  order_write: "change", order_verify: "change", dose_exception: "change", witness_confirm: "change", controlled_count: "change", handover_ack: "change", assessment_write: "change", care_plan_approve: "change", care_log_void: "change",
  incident_open: "alert", incident_review: "alert", incident_close: "alert", incident_family_notify: "alert",
  resident_absence: "change", resident_discharge: "change", resident_death: "change", booking_decide: "change", request_answer: "change", announcement_publish: "change", belonging_move: "change",
  dose_void: "change", dose_conflict_resolve: "change", witness_decline: "change", seen_mark_console: "change",
  care_plan_write: "change", visitor_log: "change", visit_task_write: "change",
  geo_read: "view",
};
export const auditKind = (action: AuditAction | null): AuditKind => (action ? KINDS[action] : "change");

/** Detail keys the console explains; any other key is shown as the server wrote it, so nothing is hidden. */
export const DETAIL_KEYS = ["alert_id", "client_at", "consent_id", "count", "created", "fields", "format", "group_count", "kind", "kinds", "member_id", "method", "month", "new_role", "old_role", "person_id", "role", "shift_count", "shift_id", "skipped", "source", "visit_id"] as const;
export const isDetailKey = (key: string): boolean => (DETAIL_KEYS as readonly string[]).includes(key);
/** Kinds of record the app reports as shown (`log_org_group_views`); never a name, a value or a record id. */
export const VIEW_KINDS = ["overview", "medications", "doses", "vitals", "appointments", "documents", "notes", "tasks", "checkins", "medical_card", "care_feed", "emergency_contacts", "report"] as const;
export const isViewKind = (kind: string): boolean => (VIEW_KINDS as readonly string[]).includes(kind);
/** What `count` counts depends on the action. */
const COUNT_TEXT: Partial<Record<AuditAction, string>> = { staff_join: "audit.joinedWithSeats", staff_step_reset: "audit.cancelledInvites", staff_unassign: "audit.cancelledInvites", staff_offboard: "audit.cancelledInvites", family_person_remove: "audit.cancelledInvites" };
/** Text key of a detail. */
export const detailText = (action: AuditAction | null, key: string): string => (key === "count" && action ? COUNT_TEXT[action] : undefined) ?? `audit.detail.${key}`;
