import type { FacilityKind } from "../types/facility";
import { isRow, num, oneOf, str, strict, type Row } from "./call";

/**
 * The whole agreement with the server part of the list import (CONSOLE-IMPORT-PLAN §7), in one file: names, arguments,
 * limits, codes and the shape of every answer. When the migrations differ, this is the only file to change.
 */
export const IMPORT_KINDS = ["structure", "residents", "patients", "contacts", "staff"] as const;
export type ImportKind = (typeof IMPORT_KINDS)[number];

export const IMPORT_RPC = {
  state: "org_import_state",
  check: "org_import_check",
  start: "org_import_start",
  apply: "org_import_apply",
  finish: "org_import_finish",
  report: "org_import_report",
  undo: "org_import_undo",
  staffSync: "org_import_staff_sync",
  contactSave: "org_patient_contact_save",
  contactDelete: "org_patient_contact_delete",
} as const;

/** Rows of one file, and of one request: the server takes 200, the console sends 100 (structure 200). */
export const MAX_IMPORT_ROWS = 2000;
export const CHECK_CHUNK = 200;
export const APPLY_CHUNK: Record<ImportKind, number> = { structure: 200, residents: 100, patients: 100, contacts: 100, staff: 100 };

/** Every key `values` may carry. The server refuses the whole request for any other one, so nothing else is ever sent. */
const PLACE = ["unit", "room", "bed"] as const;
const CONTACTS = ["contact1_name", "contact1_relation", "contact1_phone", "contact2_name", "contact2_relation", "contact2_phone"] as const;
export const WIRE_FIELDS = {
  structure: ["unit", "unit_kind", "service_type", "room", "room_capacity", "bed", "bed_count"],
  residents: ["full_name", "external_ref", "birth_year", "gender", ...PLACE, ...CONTACTS],
  patients: ["full_name", "external_ref", "address", "area", ...CONTACTS],
  contacts: ["person_ref", "person_name", "contact_name", "relation", "phone", "is_primary"],
  staff: ["email", "role"],
} as const satisfies Record<ImportKind, readonly string[]>;
export type WireField = (typeof WIRE_FIELDS)[ImportKind][number];
/** An empty cell is a key that is not sent. */
export type WireValues = Partial<Record<WireField, string | number | boolean>>;

export type RowDecision = "create" | "skip";
export interface WireRow { row: number; decision: RowDecision; values: WireValues }

/** What can be wrong with one row. Each has a text under `consoleImport:rowCodes.<CODE>`. */
export const IMPORT_ROW_CODES = [
  "NAME_REQUIRED", "NAME_TOO_LONG", "REF_TOO_LONG", "REF_MATCH", "NAME_MATCH", "DUPLICATE_IN_FILE", "NATIONAL_ID_FOUND",
  "ADDRESS_TOO_LONG", "AREA_TOO_LONG", "BIRTH_YEAR_INVALID", "GENDER_INVALID", "UNIT_REQUIRED", "UNIT_ARCHIVED",
  "ROOM_REQUIRED", "STRUCTURE_INVALID", "BED_NOT_FOUND", "BED_CLOSED", "FACILITY_BED_OCCUPIED", "FACILITY_NO_CAPACITY",
  "PERSON_REQUIRED", "PERSON_NOT_FOUND", "PERSON_AMBIGUOUS", "CONTACT_NAME_REQUIRED", "CONTACT_MATCH", "CONTACT_USE_RESIDENT",
  "PHONE_INVALID", "EMAIL_INVALID", "ROLE_INVALID", "INVITE_OPEN", "STAFF_MATCH", "INTERNAL",
] as const;
export type ImportRowCode = (typeof IMPORT_ROW_CODES)[number];
/** A code this console does not know yet: the screen says "The row could not be imported". */
export type RowCode = ImportRowCode | "UNKNOWN";
const rowCode = (value: unknown): RowCode | null => (str(value) === null ? null : (oneOf(IMPORT_ROW_CODES, value) ?? "UNKNOWN"));

/** Warnings do not stop a row. `ROLE_DEFAULTED` is the console's own; the other three come from the server too. */
export const IMPORT_WARNINGS = ["NO_REF", "NO_BED", "NO_CONTACT", "ROLE_DEFAULTED"] as const;
export type ImportWarning = (typeof IMPORT_WARNINGS)[number];

export const ROW_STATUSES = ["ready", "similar", "exists", "error"] as const;
export type RowStatus = (typeof ROW_STATUSES)[number];
export const RESULT_STATUSES = ["created", "exists", "skipped", "error"] as const;
export type ResultStatus = (typeof RESULT_STATUSES)[number];

/* ---- org_import_state ---- */
export const IMPORT_STATUSES = ["open", "finished", "undone", "undone_partly"] as const;
/** One import as `org_import_summary` tells it. */
export interface ImportRecord {
  id: string;
  kind: ImportKind;
  facilityId: string | null;
  status: (typeof IMPORT_STATUSES)[number];
  /** The same on the structure and the residents of one approval: they are undone together, residents first. */
  batchKey: string | null;
  fingerprint: string | null;
  rowTotal: number;
  /** Rows settled, and rows that failed (those may be sent again). */
  doneRows: number;
  errorRows: number;
  createdAt: string;
  createdBy: string | null;
  finishedAt: string | null;
  undoUntil: string | null;
}
export interface ImportState {
  isOpen: boolean;
  canImport: boolean;
  isDemo: boolean;
  /** A request-level code such as ORG_DPA_REQUIRED, exactly as the server names it. */
  blockedBy: string | null;
  kinds: ImportKind[];
  maxRows: number;
  dailyLeft: number | null;
  seats: { limit: number | null; used: number } | null;
  openImports: ImportRecord[];
  recentImports: ImportRecord[];
}
/** The switch is off, or this server has no import at all: nothing is drawn. */
export const IMPORT_OFF: ImportState = { isOpen: false, canImport: false, isDemo: false, blockedBy: null, kinds: [], maxRows: MAX_IMPORT_ROWS, dailyLeft: null, seats: null, openImports: [], recentImports: [] };

export function parseImportRecord(r: Row): ImportRecord | null {
  const [id, kind, rowTotal, createdAt, status] = [str(r.import_id), oneOf(IMPORT_KINDS, r.kind), num(r.row_total), str(r.created_at), oneOf(IMPORT_STATUSES, r.status)];
  if (!id || !kind || rowTotal === null || !createdAt || !status) return null;
  return {
    id, kind, status, rowTotal, createdAt, facilityId: str(r.facility_id), batchKey: str(r.batch_key), fingerprint: str(r.fingerprint), doneRows: num(r.done_rows) ?? 0,
    errorRows: num(r.error_rows) ?? 0, createdBy: str(r.created_by_name), finishedAt: str(r.finished_at), undoUntil: str(r.undo_until),
  };
}

export function parseState(data: unknown): ImportState | null {
  if (!isRow(data) || typeof data.is_open !== "boolean") return null;
  if (!data.is_open) return IMPORT_OFF;
  const openImports = strict(data.open_imports ?? [], parseImportRecord);
  const recentImports = strict(data.recent_imports ?? [], parseImportRecord);
  if (openImports === null || recentImports === null || typeof data.can_import !== "boolean" || !Array.isArray(data.kinds)) return null;
  const seats = isRow(data.seats) ? { limit: num(data.seats.limit), used: num(data.seats.used) ?? 0 } : null;
  return {
    isOpen: true, canImport: data.can_import, isDemo: data.is_demo === true, blockedBy: str(data.blocked_by),
    kinds: data.kinds.flatMap((kind: unknown) => oneOf(IMPORT_KINDS, kind) ?? []),
    maxRows: num(data.max_rows) ?? MAX_IMPORT_ROWS, dailyLeft: num(data.daily_left), seats, openImports, recentImports,
  };
}

/* ---- org_import_check ---- */
export interface CheckedRow {
  row: number;
  status: RowStatus;
  code: RowCode | null;
  field: string | null;
  warnings: ImportWarning[];
  matchId: string | null;
  /** The earlier row of the same request this one repeats. */
  matchRow: number | null;
  /** `ready_after_structure`: the bed is among the planned places and comes with the structure of the same file. */
  needsStructure: boolean;
}
export interface Place { unit: string; room?: string; bed?: string }
export interface MissingStructure { units: Place[]; rooms: Place[]; beds: Place[] }
/** Places of the licence, people in a bed now, and how many this request would add. */
export interface FacilityCapacity { licensed: number; inUse: number; adds: number }
export interface CheckReply { rows: CheckedRow[]; missing: MissingStructure; capacity: FacilityCapacity | null }
/** At most this many planned places per request. */
export const MAX_PLANNED = 4000;

function parseCheckedRow(r: Row): CheckedRow | null {
  const row = num(r.row);
  const needsStructure = r.status === "ready_after_structure" || r.needs_structure === true;
  const status = r.status === "ready_after_structure" ? "ready" : oneOf(ROW_STATUSES, r.status);
  if (row === null || status === null) return null;
  const warnings = Array.isArray(r.warnings) ? r.warnings.flatMap((item: unknown) => oneOf(IMPORT_WARNINGS, item) ?? []) : [];
  return { row, status, code: rowCode(r.code), field: str(r.field), warnings, matchId: str(r.match_id), matchRow: num(r.match_row), needsStructure };
}
function parsePlace(r: Row): Place | null {
  const [unit, room, bed] = [str(r.unit), str(r.room), str(r.bed)];
  return unit ? { unit, ...(room ? { room } : {}), ...(bed ? { bed } : {}) } : null;
}
function parseCapacity(value: unknown): FacilityCapacity | null {
  if (!isRow(value)) return null;
  const [licensed, inUse, wouldUse] = [num(value.licensed_capacity), num(value.in_use), num(value.would_use)];
  return licensed === null || inUse === null || wouldUse === null ? null : { licensed, inUse, adds: wouldUse - inUse };
}
/** Every row that was asked about must be answered: a missing one would be shown as fine. */
const coversAll = (rows: readonly { row: number }[], asked: readonly number[]): boolean => {
  const answered = new Set(rows.map((item) => item.row));
  return asked.every((row) => answered.has(row));
};
export const parseCheck = (asked: readonly number[]) => (data: unknown): CheckReply | null => {
  if (!isRow(data) || !isRow(data.missing_structure)) return null;
  const rows = strict(data.rows, parseCheckedRow);
  const [units, rooms, beds] = [strict(data.missing_structure.units, parsePlace), strict(data.missing_structure.rooms, parsePlace), strict(data.missing_structure.beds, parsePlace)];
  if (!rows || !units || !rooms || !beds || !coversAll(rows, asked)) return null;
  return { rows, missing: { units, rooms, beds }, capacity: parseCapacity(data.capacity) };
};

/* ---- org_import_start / apply / finish ---- */
export interface StartArgs { orgId: string; kind: ImportKind; facilityId: string | null; rowTotal: number; fingerprint: string; clientKey: string; /** Shared by the imports of one approval; the undo takes them back together. */ batchKey: string }
export const startParams = (args: StartArgs) => ({
  p_org_id: args.orgId, p_kind: args.kind, p_facility_id: args.facilityId, p_row_total: args.rowTotal, p_fingerprint: args.fingerprint, p_client_key: args.clientKey, p_batch_key: args.batchKey,
});
export interface StartReply { importId: string; isResumed: boolean; doneRows: number[]; finishedBefore: string | null }
export function parseStart(data: unknown): StartReply | null {
  const importId = isRow(data) ? str(data.import_id) : null;
  if (!isRow(data) || importId === null || !Array.isArray(data.done_rows)) return null;
  const doneRows = data.done_rows.map(num);
  if (!doneRows.every((row): row is number => row !== null)) return null;
  return { importId, isResumed: data.is_resumed === true, doneRows, finishedBefore: str(data.finished_before) };
}

export interface RowResult { row: number; status: ResultStatus; code: RowCode | null; field: string | null; entityId: string | null; matchRow: number | null }
export type ImportCounts = Record<string, number>;
const parseCounts = (value: unknown): ImportCounts =>
  isRow(value) ? Object.fromEntries(Object.entries(value).flatMap(([key, count]) => (num(count) === null ? [] : [[key, count as number]]))) : {};
function parseRowResult(r: Row): RowResult | null {
  const row = num(r.row ?? r.row_no);
  const status = oneOf(RESULT_STATUSES, r.status);
  return row === null || status === null ? null : { row, status, code: rowCode(r.code), field: str(r.field), entityId: str(r.entity_id), matchRow: num(r.match_row) };
}
export interface ApplyReply { rows: RowResult[]; counts: ImportCounts }
export const parseApply = (asked: readonly number[]) => (data: unknown): ApplyReply | null => {
  const rows = isRow(data) ? strict(data.rows, parseRowResult) : null;
  return isRow(data) && rows !== null && coversAll(rows, asked) ? { rows, counts: parseCounts(data.counts) } : null;
};
export const parseFinish = (data: unknown): ImportCounts | null => (isRow(data) && isRow(data.counts) ? parseCounts(data.counts) : null);

/* ---- org_import_report ---- */
/** The name is the one of the record today; owner and manager read it anyway. */
export interface TodoPerson { orgPatientId: string; name: string; row: number }
export interface ImportTodo { consentMissing: TodoPerson[]; noBed: TodoPerson[]; noContact: TodoPerson[]; profileReview: number; drafts: number }
export interface ImportReport { record: ImportRecord; rows: RowResult[]; todo: ImportTodo }

function parsePerson(r: Row): TodoPerson | null {
  const [orgPatientId, name, row] = [str(r.org_patient_id), str(r.display_name), num(r.row)];
  return orgPatientId && row !== null ? { orgPatientId, name: name ?? "", row } : null;
}
export function parseReport(data: unknown): ImportReport | null {
  if (!isRow(data) || !isRow(data.import) || !isRow(data.todo)) return null;
  const record = parseImportRecord(data.import);
  const rows = strict(data.rows, parseRowResult);
  const consentMissing = strict(data.todo.consent_missing, parsePerson);
  const noBed = strict(data.todo.no_bed, parsePerson);
  const noContact = strict(data.todo.no_contact, parsePerson);
  if (!record || !rows || !consentMissing || !noBed || !noContact) return null;
  return { record, rows, todo: { consentMissing, noBed, noContact, profileReview: num(data.todo.profile_review) ?? 0, drafts: num(data.todo.drafts) ?? 0 } };
}

/* ---- org_import_undo / staff_sync ---- */
export const UNDO_COUNTS = ["units", "rooms", "beds", "people", "contacts", "drafts"] as const;
export interface KeptItem { row: number; entity: string; code: string }
export interface UndoReply { removed: ImportCounts; kept: KeptItem[]; isDone: boolean }
export function parseUndo(data: unknown): UndoReply | null {
  if (!isRow(data) || typeof data.is_done !== "boolean" || !isRow(data.removed)) return null;
  const kept = strict(data.kept, (r) => {
    const [row, entity, code] = [num(r.row), str(r.entity), str(r.code)];
    return row !== null && entity && code ? { row, entity, code } : null;
  });
  return kept === null ? null : { removed: parseCounts(data.removed), kept, isDone: data.is_done };
}
export interface StaffSync { sent: number; draft: number }
export function parseStaffSync(data: unknown): StaffSync | null {
  const [sent, draft] = isRow(data) ? [num(data.sent), num(data.draft)] : [null, null];
  return sent === null || draft === null ? null : { sent, draft };
}

/** A resident or structure import belongs to one facility, patients and staff to none, contacts to either (§6.1). */
export const facilityNeed: Record<ImportKind, "required" | "none" | "optional"> = { structure: "required", residents: "required", patients: "none", staff: "none", contacts: "optional" };
/** The unit service type a facility's kind decides by itself; `null` = the file or the user has to say (§3). */
export const serviceTypeOf: Record<FacilityKind, "residential" | "care" | null> = { rest_home: "residential", care_center: "care", mixed: null };
