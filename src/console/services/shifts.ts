import type { OrgShift, ShiftInput } from "../types/org";
import { list, run, runPaged, str, type Row } from "./call";
import { orgError } from "./errors";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

const COLUMNS = "id, group_id, org_patient_id, caregiver_user_id, caregiver_name_snapshot, starts_at, ends_at, note";

export function parseShift(r: Row): OrgShift | null {
  const id = str(r.id);
  const startsAt = str(r.starts_at);
  const endsAt = str(r.ends_at);
  if (!id || !startsAt || !endsAt) return null;
  return { id, groupId: str(r.group_id), orgPatientId: str(r.org_patient_id), caregiverUserId: str(r.caregiver_user_id), caregiverName: str(r.caregiver_name_snapshot), startsAt, endsAt, note: str(r.note) };
}

/** Scheduled shifts that touch the given span, also those that started before it. */
export const fetchShiftsBetween = (orgId: string, fromIso: string, toIso: string): Promise<OrgResult<OrgShift[]>> =>
  runPaged(
    (from, to) => getSupabase().from("org_shifts").select(COLUMNS).eq("org_id", orgId).eq("status", "scheduled").gt("ends_at", fromIso).lt("starts_at", toIso).order("starts_at").order("id").range(from, to),
    parseShift,
  );

const toRow = (input: ShiftInput) => ({ group_id: input.groupId, caregiver_user_id: input.caregiverUserId, starts_at: input.startsAt, ends_at: input.endsAt, note: input.note });
const firstShift = (data: unknown): OrgShift | null => list(data, parseShift)[0] ?? null;

/** Plain table writes: the guard trigger decides (overlap, consent, assignment, 90 days) and writes the audit row. */
export const createShift = (orgId: string, input: ShiftInput): Promise<OrgResult<OrgShift>> =>
  run(() => getSupabase().from("org_shifts").insert({ org_id: orgId, ...toRow(input) }).select(COLUMNS), firstShift);

/** Row security hides a row instead of raising: no row in the answer means nothing was written. */
async function writeOne(request: () => PromiseLike<{ data: unknown; error: unknown }>): Promise<OrgResult<true>> {
  const result = await run(request, (data) => (Array.isArray(data) ? { size: data.length } : null));
  if (!result.ok) return result;
  return result.data.size > 0 ? { ok: true, data: true } : { ok: false, error: orgError("NOT_FOUND") };
}

export const updateShift = (orgId: string, shiftId: string, input: ShiftInput): Promise<OrgResult<true>> =>
  writeOne(() => getSupabase().from("org_shifts").update(toRow(input)).eq("org_id", orgId).eq("id", shiftId).select("id"));

/** The status and nothing else: the guard refuses a cancellation that touches another column (ORG_SHIFT_CANCEL_ONLY). */
export const cancelShift = (orgId: string, shiftId: string): Promise<OrgResult<true>> =>
  writeOne(() => getSupabase().from("org_shifts").update({ status: "cancelled" }).eq("org_id", orgId).eq("id", shiftId).select("id"));
