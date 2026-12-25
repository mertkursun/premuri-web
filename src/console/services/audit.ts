import { AUDIT_ACTIONS, type AuditAction, type AuditEntry } from "../types/org";
import { isRow, list, numeric, oneOf, run, runPaged, str, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

export const AUDIT_PAGE = 50;
const COLUMNS = "id, actor_user_id, actor_role, org_patient_id, action, detail, occurred_at";

export interface AuditFilter { actorUserId: string | null; orgPatientId: string | null; action: AuditAction | null; fromIso: string | null; toIso: string | null }

const detailText = (value: unknown): string => (Array.isArray(value) ? value.map(String).join(", ") : String(value));

export function parseAudit(r: Row): AuditEntry | null {
  const id = numeric(r.id);
  const rawAction = str(r.action);
  const occurredAt = str(r.occurred_at);
  if (id === null || !rawAction || !occurredAt) return null;
  const detail = isRow(r.detail) ? Object.fromEntries(Object.entries(r.detail).flatMap(([key, value]) => (value === null ? [] : [[key, detailText(value)]]))) : {};
  return { id, rawAction, occurredAt, detail, action: oneOf(AUDIT_ACTIONS, rawAction), actorUserId: str(r.actor_user_id), actorRole: str(r.actor_role) ?? "system", orgPatientId: str(r.org_patient_id) };
}

function filtered(orgId: string, filter: AuditFilter) {
  let query = getSupabase().from("org_access_log").select(COLUMNS).eq("org_id", orgId);
  if (filter.actorUserId) query = query.eq("actor_user_id", filter.actorUserId);
  if (filter.orgPatientId) query = query.eq("org_patient_id", filter.orgPatientId);
  if (filter.action) query = query.eq("action", filter.action);
  if (filter.fromIso) query = query.gte("occurred_at", filter.fromIso);
  if (filter.toIso) query = query.lt("occurred_at", filter.toIso);
  return query;
}

export interface AuditPage { rows: AuditEntry[]; nextBefore: number | null }

/** One page, newest first. The key is the record number, so rows written meanwhile never shift a page. */
export const fetchAuditPage = (orgId: string, filter: AuditFilter, before: number | null): Promise<OrgResult<AuditPage>> =>
  run(
    () => {
      const query = filtered(orgId, filter);
      return (before === null ? query : query.lt("id", before)).order("id", { ascending: false }).limit(AUDIT_PAGE);
    },
    (data) => {
      if (!Array.isArray(data)) return null;
      const rows = list(data, parseAudit);
      return { rows, nextBefore: data.length === AUDIT_PAGE ? (rows[rows.length - 1]?.id ?? null) : null };
    },
  );

/** Everything the filter matches, for the CSV. */
export const fetchAuditAll = (orgId: string, filter: AuditFilter): Promise<OrgResult<AuditEntry[]>> =>
  runPaged((from, to) => filtered(orgId, filter).order("id", { ascending: false }).range(from, to), parseAudit);

const LAST_CHANGES = 100;
export interface SettingsChange { fields: string[]; actorUserId: string | null; occurredAt: string }
/** The latest settings changes; only names of changed columns are in the log. Owners and managers may read it. */
export const fetchSettingsChanges = (orgId: string): Promise<OrgResult<SettingsChange[]>> =>
  run(
    () => getSupabase().from("org_access_log").select(COLUMNS).eq("org_id", orgId).eq("action", "settings_change").order("id", { ascending: false }).limit(LAST_CHANGES),
    (data) => (Array.isArray(data) ? list(data, parseAudit).map((entry) => ({ fields: (entry.detail.fields ?? "").split(", "), actorUserId: entry.actorUserId, occurredAt: entry.occurredAt })) : null),
  );

const HISTORY_ROWS = 50;
const ASSIGNMENT_ACTIONS: readonly AuditAction[] = ["staff_assign", "staff_unassign"];
/** Whose history: a person's seats (the `member_id` of the audit detail) or a patient's staff. */
export type AssignmentScope = { memberId: string } | { orgPatientId: string };

/** The newest assign and remove rows of one person or one patient (owner and manager; a plain read of the log). */
export const fetchAssignmentHistory = (orgId: string, scope: AssignmentScope): Promise<OrgResult<AuditEntry[]>> =>
  run(
    () => {
      const query = getSupabase().from("org_access_log").select(COLUMNS).eq("org_id", orgId).in("action", [...ASSIGNMENT_ACTIONS]);
      return ("memberId" in scope ? query.eq("detail->>member_id", scope.memberId) : query.eq("org_patient_id", scope.orgPatientId)).order("id", { ascending: false }).limit(HISTORY_ROWS);
    },
    (data) => (Array.isArray(data) ? list(data, parseAudit) : null),
  );
