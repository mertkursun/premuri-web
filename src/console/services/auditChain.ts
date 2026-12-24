import type { ChainResult } from "../types/org";
import { isRow, numeric, run, str } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/** Before any organization existed: the first part reaches back to the first record, whatever its date. */
const CHAIN_START = "2020-01-01T00:00:00Z";
const MINUTE = 60_000;

const verifyPart = (orgId: string, from: string, to: string): Promise<OrgResult<ChainResult>> =>
  run(
    () => getSupabase().rpc("verify_org_access_log", { p_org_id: orgId, p_from: from, p_to: to }),
    (data) => {
      const checked = isRow(data) ? numeric(data.checked) : null;
      return isRow(data) && typeof data.ok === "boolean" && checked !== null ? { isOk: data.ok, checked, firstBadId: numeric(data.first_bad_id) } : null;
    },
  );

/** Time of the oldest record, or of the newest one before `before`; null = there is none. */
async function recordTime(orgId: string, before: string | null): Promise<OrgResult<{ at: string | null }>> {
  return run(
    () => {
      const query = getSupabase().from("org_access_log").select("id, occurred_at").eq("org_id", orgId);
      return (before === null ? query : query.lt("occurred_at", before)).order("id", { ascending: before === null }).limit(1);
    },
    (data) => (Array.isArray(data) ? { at: isRow(data[0]) ? str(data[0].occurred_at) : null } : null),
  );
}

/** Month starts (UTC) after `from`, up to `to`. */
export function monthStarts(from: Date, to: Date): string[] {
  const count = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth();
  return Array.from({ length: Math.max(count, 0) }, (_, i) => new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + i + 1, 1)).toISOString());
}

/**
 * The whole chain, month by month: one request over years of view records would run into the time limit. The server does not
 * compare the first record of a part with the one before it, so each part starts AT the last record of the previous one;
 * otherwise a record removed at the turn of a month would go unseen.
 */
export async function verifyChain(orgId: string): Promise<OrgResult<ChainResult>> {
  const oldest = await recordTime(orgId, null);
  if (!oldest.ok) return oldest;
  const now = new Date();
  const end = new Date(now.getTime() + MINUTE).toISOString();
  const bounds = oldest.data.at === null ? [] : monthStarts(new Date(oldest.data.at), now);
  let from = CHAIN_START;
  let checked = 0;
  for (const [i, to] of [...bounds, end].entries()) {
    const part = await verifyPart(orgId, from, to);
    if (!part.ok) return part;
    checked += part.data.checked - (i > 0 && part.data.checked > 0 ? 1 : 0);
    if (!part.data.isOk) return { ok: true, data: { ...part.data, checked } };
    if (to === end) break;
    const last = await recordTime(orgId, to);
    if (!last.ok) return last;
    from = last.data.at ?? CHAIN_START;
  }
  return { ok: true, data: { isOk: true, checked, firstBadId: null } };
}
