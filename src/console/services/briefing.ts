import type { Briefing, BriefingItem } from "../lib/briefingModel";
import { isRow, list, num, run, str } from "./call";
import type { OrgError } from "./errors";
import { getSupabase } from "./supabase";

/** PostgREST / Postgres "there is no such function": the server has not got the feature yet. */
export const isMissingFunction = (error: OrgError): boolean => error.dbCode === "PGRST202" || error.dbCode === "42883";

const parseItem = (row: Record<string, unknown>): BriefingItem | null => {
  const code = str(row.code);
  const count = num(row.count);
  return code && count !== null && count > 0 ? { code, count, oldestAt: str(row.oldest_at), alertIds: Array.isArray(row.alert_ids) ? row.alert_ids.filter((id): id is string => typeof id === "string") : [] } : null;
};

function parseBriefing(data: unknown): Briefing | null {
  if (!isRow(data) || !Array.isArray(data.home) || !Array.isArray(data.facility)) return null;
  const total = num(data.total);
  const generatedAt = str(data.generated_at);
  if (total === null || !generatedAt) return null;
  const facilities = list(data.facility, (row) => {
    const facilityId = str(row.facility_id);
    if (!facilityId) return null;
    return { facilityId, name: str(row.name) ?? "", serviceType: str(row.service_type), items: list(row.items, parseItem) };
  });
  return { generatedAt, total, home: list(data.home, parseItem), facilities };
}

/** Null = the server has no briefing yet (the card is not drawn); a failed read is thrown. */
export async function fetchBriefing(orgId: string, facilityId: string | null): Promise<Briefing | null> {
  const result = await run(() => getSupabase().rpc("console_briefing", { p_org_id: orgId, p_facility_id: facilityId }), parseBriefing);
  if (result.ok) return result.data;
  if (isMissingFunction(result.error)) return null;
  throw result.error;
}
