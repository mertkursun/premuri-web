import { ORG_ROLES } from "../types/org";
import { JOIN_ROLES, STEP_STATES, type RecentJoin, type StepStatus } from "../types/step";
import { done, isRow, list, oneOf, retryBusy, run, str, type Row } from "./call";
import { toOrgError } from "./errors";
import { functionError } from "./invites";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/** PostgREST: the function is not on this server (yet). */
const NO_SUCH_FUNCTION = "PGRST202";

function parseStatus(r: Row): StepStatus | null {
  const memberId = str(r.member_id);
  const role = oneOf(ORG_ROLES, r.role);
  const state = oneOf(STEP_STATES, r.state);
  if (!memberId || !role || !state) return null;
  return {
    memberId, role, state,
    name: str(r.member_name),
    enrolledAt: str(r.enrolled_at),
    clientSeenAt: str(r.client_seen_at),
    resetAt: str(r.reset_at),
    confirmedAt: str(r.confirmed_at),
    confirmedBy: str(r.confirmed_by_name),
    canConfirm: r.can_confirm === true,
    isRequired: r.is_required === true,
  };
}

/** `null` = the server does not have the second step yet; the console then says nothing about it. */
export async function fetchStepStatus(orgId: string): Promise<OrgResult<StepStatus[] | null>> {
  const result = await run(() => getSupabase().rpc("org_staff_step_status", { p_org_id: orgId }), (data) => (Array.isArray(data) ? list(data, parseStatus) : null));
  return !result.ok && result.error.dbCode === NO_SUCH_FUNCTION ? { ok: true, data: null } : result;
}

/** One person at a time; there is no call for several. */
export const confirmStaffStep = (memberId: string): Promise<OrgResult<true>> => run(() => getSupabase().rpc("org_confirm_staff_step", { p_member_id: memberId }), done);

function parseJoin(r: Row): RecentJoin | null {
  const seatId = str(r.seat_id);
  const groupId = str(r.group_id);
  const role = oneOf(JOIN_ROLES, r.role);
  const joinedAt = str(r.joined_at);
  if (!seatId || !groupId || !role || !joinedAt) return null;
  return { seatId, groupId, role, joinedAt, patientName: str(r.patient_name), personName: str(r.person_name), isInvitedByThisPerson: typeof r.invited_by_this_person === "boolean" ? r.invited_by_this_person : null, canRemove: r.can_remove === true };
}

/** Newest first. A row that cannot be read fails the whole answer: leaving it out would hide the very person to look for. */
export const fetchRecentJoins = (memberId: string): Promise<OrgResult<RecentJoin[]>> =>
  run(
    () => getSupabase().rpc("org_staff_recent_joins", { p_member_id: memberId }),
    (data) => {
      if (!Array.isArray(data)) return null;
      const joins = data.map((row) => (isRow(row) ? parseJoin(row) : null));
      return joins.every((join) => join !== null) ? joins : null;
    },
  );

/** Takes a family member out of a group of the organization; owner and manager only. */
export const removeGroupPerson = (seatId: string): Promise<OrgResult<true>> => run(() => getSupabase().rpc("org_remove_group_person", { p_seat_id: seatId }), done);

export const CONSOLE_STEP_RESET_FUNCTION = "org-console-step-reset";

/**
 * An owner removes the two-step verification of a manager or coordinator who lost the phone. The server decides who may
 * (owner, aal2, not oneself, not an owner or a carer), signs the person out and writes the audit row.
 * ORG_STEP_RESET_INCOMPLETE = signed out but a factor is left: the same call finishes it.
 */
export const resetConsoleStep = (memberId: string): Promise<OrgResult<true>> => retryBusy(() => resetConsoleStepOnce(memberId));

async function resetConsoleStepOnce(memberId: string): Promise<OrgResult<true>> {
  try {
    const { data, error } = await getSupabase().functions.invoke<unknown>(CONSOLE_STEP_RESET_FUNCTION, { body: { memberId } });
    if (error) return { ok: false, error: await functionError(error) };
    return isRow(data) && data.status === "reset" ? { ok: true, data: true } : { ok: false, error: toOrgError(null) };
  } catch (error: unknown) {
    return { ok: false, error: toOrgError(error) };
  }
}
