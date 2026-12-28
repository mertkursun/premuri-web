import { done, run } from "./call";
import { orgError } from "./errors";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

export type ExportKind = "visits" | "audit" | "bulk_skipped" | "staff_load" | "inspection";

/**
 * Writes the audit row of a CSV made in the browser (`export_csv` for visits, the skipped pairs of a bulk assignment and the staff load table, `audit_export` for the audit log, `inspection_export` for the audit readiness list) BEFORE
 * the file exists. Callers build the file only after `ok`; an unexplained failure says that nothing was downloaded.
 */
export async function logExport(orgId: string, kind: ExportKind, count: number): Promise<OrgResult<true>> {
  const result = await run(() => getSupabase().rpc("org_log_export", { p_org_id: orgId, p_kind: kind, p_count: count }), done);
  return !result.ok && result.error.code === "UNKNOWN" ? { ok: false, error: orgError("EXPORT_LOG_FAILED") } : result;
}
