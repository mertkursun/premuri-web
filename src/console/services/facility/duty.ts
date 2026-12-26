import { DUTY_STATUSES, type DutySession } from "../../types/facility";
import { done, embedded, oneOf, run, runPaged, str, type PagedResult, type Row } from "../call";
import { orgError } from "../errors";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";

/** Duty sessions (CARE-HOME-API §6): read from the table, by scope. Nothing here writes a session. */
const COLUMNS = "id, unit_id, user_id, user_name_snapshot, shift_id, started_at, ended_at, is_offline, status, org_unit_shifts(starts_at, ends_at)";

export function parseDutySession(r: Row): DutySession | null {
  const id = str(r.id);
  const unitId = str(r.unit_id);
  const startedAt = str(r.started_at);
  const status = oneOf(DUTY_STATUSES, r.status);
  if (!id || !unitId || !startedAt || !status) return null;
  const shift = embedded(r.org_unit_shifts);
  return { id, unitId, userId: str(r.user_id), nameOnRecord: str(r.user_name_snapshot), plannedStart: str(shift?.starts_at), plannedEnd: str(shift?.ends_at), startedAt, endedAt: str(r.ended_at), isOffline: r.is_offline === true, status };
}

/** Sessions that started in `[from, to)`, newest first. */
export const fetchDutySessions = (orgId: string, from: string, to: string): Promise<PagedResult<DutySession>> =>
  runPaged(
    (first, last) => getSupabase().from("org_duty_sessions").select(COLUMNS).eq("org_id", orgId).gte("started_at", from).lt("started_at", to).order("started_at", { ascending: false }).order("id").range(first, last),
    parseDutySession,
  );

/** Who is on duty now: the open sessions of the organisation. */
export const fetchOpenDuty = (orgId: string): Promise<PagedResult<DutySession>> =>
  runPaged((first, last) => getSupabase().from("org_duty_sessions").select(COLUMNS).eq("org_id", orgId).eq("status", "open").order("started_at").order("id").range(first, last), parseDutySession);

/**
 * The audit row of the duty CSV, written BEFORE the file exists (the rule of every console export). The existing
 * `org_log_export` is asked for the kind `duty_sessions`; a server that does not know the kind refuses, and then no
 * file is made.
 */
export async function logDutyExport(orgId: string, count: number): Promise<OrgResult<true>> {
  const result = await run(() => getSupabase().rpc("org_log_export", { p_org_id: orgId, p_kind: "duty_sessions", p_count: count }), done);
  return !result.ok && result.error.code === "UNKNOWN" ? { ok: false, error: orgError("EXPORT_LOG_FAILED") } : result;
}
