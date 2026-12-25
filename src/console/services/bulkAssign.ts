import type { AssignCandidate, AssignCandidates, BulkAssignResult, BulkPair, BulkSkip, BulkUnassignResult } from "../types/org";
import { hasOnly, isRow, num, oneOf, run, str, strict, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/**
 * Bulk assignment (gap plan G05; `20270120000002_org_bulk_assign.sql`). The server answers in snake_case; the parsers
 * below are the only place that knows those names. An answer with an unknown field, or of the other run kind than
 * asked for, is a failure: the screen never shows numbers it did not understand.
 */
const PAIR_KEYS = ["member_id", "group_id"] as const;
const SKIP_KEYS = [...PAIR_KEYS, "code", "limit", "current"] as const;
const ASSIGN_KEYS = ["dry_run", "assigned", "already", "to_assign", "skipped"] as const;
const UNASSIGN_KEYS = ["dry_run", "removed", "not_assigned", "shifts_cancelled", "skipped"] as const;
const CANDIDATE_KEYS = ["org_patient_id", "group_id", "display_name", "external_ref", "area_label", "status", "has_consent", "caregiver_count", "caregiver_limit", "team_ids"] as const;
const CANDIDATE_STATUSES = ["pending_consent", "active"] as const;
/** The only group role this screen gives (product decision 2026-12-25): a carer, never a group lead. */
const BULK_GROUP_ROLE = "caregiver";

function parsePair(r: Row): BulkPair | null {
  const memberId = str(r.member_id);
  const groupId = str(r.group_id);
  return hasOnly(r, PAIR_KEYS) && memberId && groupId ? { memberId, groupId } : null;
}

/** Any code is kept as the server wrote it; the screen has a generic line for the ones it does not know. */
function parseSkip(r: Row): BulkSkip | null {
  const memberId = str(r.member_id);
  const groupId = str(r.group_id);
  const code = str(r.code);
  return hasOnly(r, SKIP_KEYS) && memberId && groupId && code ? { memberId, groupId, code, limit: num(r.limit), current: num(r.current) } : null;
}

export function parseBulkAssign(data: unknown): BulkAssignResult | null {
  if (!isRow(data) || !hasOnly(data, ASSIGN_KEYS) || typeof data.dry_run !== "boolean") return null;
  const assigned = num(data.assigned);
  const already = num(data.already);
  const skipped = strict(data.skipped, parseSkip);
  /* Only the dry run lists the pairs it would write. */
  const toAssign = data.dry_run ? strict(data.to_assign, parsePair) : [];
  if (assigned === null || already === null || !skipped || !toAssign) return null;
  return { isDryRun: data.dry_run, assigned, already, toAssign, skipped };
}

export function parseBulkUnassign(data: unknown): BulkUnassignResult | null {
  if (!isRow(data) || !hasOnly(data, UNASSIGN_KEYS) || typeof data.dry_run !== "boolean") return null;
  const removed = num(data.removed);
  const notAssigned = num(data.not_assigned);
  const shiftsCancelled = num(data.shifts_cancelled);
  const skipped = strict(data.skipped, parseSkip);
  if (removed === null || notAssigned === null || shiftsCancelled === null || !skipped) return null;
  return { isDryRun: data.dry_run, removed, notAssigned, shiftsCancelled, skipped };
}

function parseCandidate(r: Row): AssignCandidate | null {
  const orgPatientId = str(r.org_patient_id);
  const groupId = str(r.group_id);
  const displayName = str(r.display_name);
  const status = oneOf(CANDIDATE_STATUSES, r.status);
  const teams = Array.isArray(r.team_ids) ? r.team_ids : null;
  if (!hasOnly(r, CANDIDATE_KEYS) || !orgPatientId || !groupId || !displayName || !status || typeof r.has_consent !== "boolean" || !teams) return null;
  return {
    orgPatientId, groupId, displayName, status,
    externalRef: str(r.external_ref),
    areaLabel: str(r.area_label),
    hasConsent: r.has_consent,
    caregiverCount: num(r.caregiver_count),
    caregiverLimit: num(r.caregiver_limit),
    teamIds: teams.flatMap((id) => str(id) ?? []),
  };
}

export function parseCandidates(data: unknown): AssignCandidates | null {
  if (!isRow(data) || !hasOnly(data, ["candidates", "is_truncated"]) || typeof data.is_truncated !== "boolean") return null;
  const candidates = strict(data.candidates, parseCandidate);
  return candidates ? { candidates, isTruncated: data.is_truncated } : null;
}

/** The answer must be of the run that was asked for: a preview is never taken for a result, nor the other way round. */
const ofRun = <T extends { isDryRun: boolean }>(isDryRun: boolean, parse: (data: unknown) => T | null) => (data: unknown): T | null => {
  const value = parse(data);
  return value && value.isDryRun === isDryRun ? value : null;
};

/** The patient column of the bulk screen: every pending and active patient in one answer. Each read is one audit row. */
export const fetchAssignCandidates = (orgId: string): Promise<OrgResult<AssignCandidates>> =>
  run(() => getSupabase().rpc("console_assign_candidates", { p_org_id: orgId }), parseCandidates);

/** `isDryRun` = the server's own preview: same checks, nothing written. At most 500 pairs. */
export const bulkAssign = (orgId: string, memberIds: readonly string[], groupIds: readonly string[], isDryRun: boolean): Promise<OrgResult<BulkAssignResult>> =>
  run(
    () => getSupabase().rpc("org_bulk_assign", { p_org_id: orgId, p_member_ids: [...memberIds], p_group_ids: [...groupIds], p_group_role: BULK_GROUP_ROLE, p_dry_run: isDryRun }),
    ofRun(isDryRun, parseBulkAssign),
  );

export const bulkUnassign = (orgId: string, memberIds: readonly string[], groupIds: readonly string[], isDryRun: boolean): Promise<OrgResult<BulkUnassignResult>> =>
  run(
    () => getSupabase().rpc("org_bulk_unassign", { p_org_id: orgId, p_member_ids: [...memberIds], p_group_ids: [...groupIds], p_dry_run: isDryRun }),
    ofRun(isDryRun, parseBulkUnassign),
  );

/** `org_apply_team` as the server's preview only: the whole team, nothing written. The real run goes in parts (`applyTeamPart`). */
export const previewTeam = (teamId: string): Promise<OrgResult<BulkAssignResult>> =>
  run(() => getSupabase().rpc("org_apply_team", { p_team_id: teamId, p_dry_run: true }), ofRun(true, parseBulkAssign));

/** One part of a real team run; `nextOffset` is where the next part starts, null after the last one. */
export interface TeamPart { run: BulkAssignResult; nextOffset: number | null }
const PART_KEYS = ["dry_run", "assigned", "already", "skipped", "shifts_cancelled", "has_more", "next_offset"] as const;

export function parseTeamPart(data: unknown): TeamPart | null {
  if (!isRow(data) || !hasOnly(data, PART_KEYS) || data.dry_run !== false || typeof data.has_more !== "boolean") return null;
  const assigned = num(data.assigned);
  const already = num(data.already);
  const skipped = strict(data.skipped, parseSkip);
  const nextOffset = data.next_offset === null || data.next_offset === undefined ? null : num(data.next_offset);
  const isNextValid = data.has_more ? nextOffset !== null && Number.isInteger(nextOffset) && nextOffset > 0 : data.next_offset === null || data.next_offset === undefined;
  const isShiftsValid = data.shifts_cancelled === undefined || num(data.shifts_cancelled) !== null;
  if (assigned === null || already === null || !skipped || !isNextValid || !isShiftsValid) return null;
  return { run: { isDryRun: false, assigned, already, toAssign: [], skipped }, nextOffset };
}

/**
 * `org_apply_team_part`: at most 50 pairs of the team, written. `offset` is 0 or the `nextOffset` of the part before.
 * An answer that does not move forward is refused, so the parts can never go round in a circle.
 */
export const applyTeamPart = (teamId: string, offset: number): Promise<OrgResult<TeamPart>> =>
  run(
    () => getSupabase().rpc("org_apply_team_part", { p_team_id: teamId, p_offset: offset }),
    (data) => {
      const part = parseTeamPart(data);
      return part && (part.nextOffset === null || part.nextOffset > offset) ? part : null;
    },
  );
