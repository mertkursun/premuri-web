import { runPaged, str, type Row } from "../call";
import { getSupabase } from "../supabase";

/** A register row that is no resident (`org_patients.facility_id` null, 20270201000001) and not archived is a home-care patient. */
const isHomeCareRow = (r: Row): boolean => str(r.facility_id) === null && r.status !== "archived";

/**
 * Does this facility-mode organisation also look after people at home? One plain read of the register (administrative
 * columns only, no audit row). Every doubt is "yes": a refused or failed read, a server without the column, a register
 * longer than the ceiling. Never throws.
 */
export async function fetchHasHomeCare(orgId: string): Promise<boolean> {
  try {
    const result = await runPaged((from, to) => getSupabase().from("org_patients").select("id, status, facility_id").eq("org_id", orgId).order("id").range(from, to), (row) => ({ isHomeCare: isHomeCareRow(row) }));
    if (!result.ok || result.isTruncated) return true;
    return result.data.some((row) => row.isHomeCare);
  } catch {
    return true;
  }
}
