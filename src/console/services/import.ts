import { isRow, num, oneOf, runPaged, str, type PagedResult, type Row } from "./call";
/* `runFacilityMed`: a refusal of the facility side keeps its own text; a server without these functions leaves the facility pages alone. */
import { isMissingFunction, runFacilityMed as run } from "./facility/call";
import * as contract from "./importContract";
import type { ApplyReply, CheckReply, ImportCounts, ImportKind, ImportReport, ImportState, Place, StaffSync, StartArgs, StartReply, UndoReply, WireRow } from "./importContract";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/** The list import's calls (CONSOLE-IMPORT-PLAN §7). Names, arguments and answers are agreed in `importContract.ts`. */
const { IMPORT_RPC } = contract;

/** A server without the import answers like one whose switch is off. */
export async function fetchImportState(orgId: string): Promise<OrgResult<ImportState>> {
  const result = await run(() => getSupabase().rpc(IMPORT_RPC.state, { p_org_id: orgId }), contract.parseState);
  return !result.ok && (result.error.code === "IMPORT_DISABLED" || isMissingFunction(result.error)) ? { ok: true, data: contract.IMPORT_OFF } : result;
}

const rowNumbers = (rows: readonly WireRow[]): number[] => rows.map((row) => row.row);

/** Writes nothing; a demo organization may ask too. `planned`: the beds this file would create first. At most `CHECK_CHUNK` rows; `checkAll` (lib/import/run) splits a longer list. */
export const checkRows = (orgId: string, kind: ImportKind, facilityId: string | null, rows: readonly WireRow[], planned: readonly Place[] = []): Promise<OrgResult<CheckReply>> =>
  run(() => getSupabase().rpc(IMPORT_RPC.check, { p_org_id: orgId, p_kind: kind, p_facility_id: facilityId, p_rows: rows, p_planned: planned.slice(0, contract.MAX_PLANNED) }), contract.parseCheck(rowNumbers(rows)));

export const startImport = (args: StartArgs): Promise<OrgResult<StartReply>> => run(() => getSupabase().rpc(IMPORT_RPC.start, contract.startParams(args)), contract.parseStart);

/** Safe to send again: a row the server has already settled is answered from its record. */
export const applyRows = (importId: string, rows: readonly WireRow[]): Promise<OrgResult<ApplyReply>> =>
  run(() => getSupabase().rpc(IMPORT_RPC.apply, { p_import_id: importId, p_rows: rows }), contract.parseApply(rowNumbers(rows)));

export const finishImport = (importId: string): Promise<OrgResult<ImportCounts>> => run(() => getSupabase().rpc(IMPORT_RPC.finish, { p_import_id: importId }), contract.parseFinish);
export const fetchImportReport = (importId: string): Promise<OrgResult<ImportReport>> => run(() => getSupabase().rpc(IMPORT_RPC.report, { p_import_id: importId }), contract.parseReport);
/** `isDryRun` only counts. The real one takes at most 200 items per call: repeat it until `isDone`. The imports of the same approval go with it. */
export const undoImport = (importId: string, isDryRun: boolean): Promise<OrgResult<UndoReply>> => run(() => getSupabase().rpc(IMPORT_RPC.undo, { p_import_id: importId, p_dry_run: isDryRun, p_with_batch: true }), contract.parseUndo);
export const syncStaffDrafts = (importId: string): Promise<OrgResult<StaffSync>> => run(() => getSupabase().rpc(IMPORT_RPC.staffSync, { p_import_id: importId }), contract.parseStaffSync);

const DRAFT_ROLES = ["manager", "coordinator", "caregiver"] as const;
export interface StaffDraft { id: string; email: string; role: (typeof DRAFT_ROLES)[number] }
function parseDraft(r: Row): StaffDraft | null {
  const [id, email, role] = [str(r.id), str(r.email), oneOf(DRAFT_ROLES, r.role)];
  return id && email && role ? { id, email, role } : null;
}
/** Invitations an import prepared and nobody has sent yet. They go out through `inviteStaff`, then `syncStaffDrafts`. */
export const fetchStaffDrafts = (importId: string): Promise<PagedResult<StaffDraft>> =>
  runPaged((from, to) => getSupabase().from("org_import_staff_drafts").select("id, email, role").eq("import_id", importId).eq("status", "draft").order("row_no").order("id").range(from, to), parseDraft);

/** The country decides whether a phone may be written without its code. Unknown = the server's own default. */
const DEFAULT_COUNTRY = "TR";
export async function fetchOrgCountry(orgId: string): Promise<string> {
  const result = await run(() => getSupabase().from("organizations").select("country_code").eq("id", orgId).maybeSingle(), (data) => (isRow(data) ? (str(data.country_code) ?? DEFAULT_COUNTRY) : DEFAULT_COUNTRY));
  return result.ok ? result.data : DEFAULT_COUNTRY;
}

/** Who is in the register already: only a number, so that no list is read (and no audit row written) for it. `null` = looked after at home. */
export const fetchPeopleCount = (orgId: string, facilityId: string | null): Promise<OrgResult<number>> =>
  run(async () => {
    const people = getSupabase().from("org_patients").select("id", { count: "exact", head: true }).eq("org_id", orgId).in("status", ["pending_consent", "active"]);
    const { count, error } = await (facilityId === null ? people.is("facility_id", null) : people.eq("facility_id", facilityId));
    return { data: count, error };
  }, num);
