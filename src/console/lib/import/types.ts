import type { ImportKind, ImportWarning, RowCode, RowStatus, WireValues } from "../../services/importContract";

/** One sheet as text. `rows[0]` is row 1 of the sheet: blank rows stay, so a row number always points into the file. */
export type Cell = string | null;
export type SheetIssue = "FILE_TOO_MANY_ROWS" | "FILE_TOO_MANY_COLUMNS";
export interface SheetTable { name: string; rows: readonly (readonly Cell[])[]; issue: SheetIssue | null; /** With `issue`: how many rows or columns there are. */ count?: number }

/** Why a file could not be read. Each has a text under `consoleImport:fileErrors.<CODE>`. */
export const FILE_ERRORS = [
  "FILE_TOO_LARGE", "FILE_UNPACKED_TOO_LARGE", "FILE_OLD_FORMAT", "FILE_TYPE", "FILE_EMPTY", "FILE_UNREADABLE", "FILE_UNSAFE",
  "FILE_TOO_MANY_SHEETS", "FILE_TOO_MANY_ROWS", "FILE_TOO_MANY_COLUMNS", "FILE_TIMEOUT",
] as const;
export type FileErrorCode = (typeof FILE_ERRORS)[number];
export class FileError extends Error {
  readonly code: FileErrorCode;
  readonly count: number | undefined;
  constructor(code: FileErrorCode, count?: number) {
    super(code);
    this.code = code;
    this.count = count;
  }
}

/** What a column can be. `first_name`, `last_name` are joined, and staff's `full_name` never leaves the browser. */
export const FIELDS = {
  structure: ["unit", "unit_kind", "service_type", "room", "room_capacity", "bed", "bed_count"],
  residents: ["full_name", "first_name", "last_name", "external_ref", "birth_year", "gender", "unit", "room", "bed", "contact1_name", "contact1_relation", "contact1_phone", "contact2_name", "contact2_relation", "contact2_phone"],
  patients: ["full_name", "first_name", "last_name", "external_ref", "address", "area", "contact1_name", "contact1_relation", "contact1_phone", "contact2_name", "contact2_relation", "contact2_phone"],
  contacts: ["person_ref", "person_name", "contact_name", "relation", "phone", "is_primary"],
  staff: ["email", "role", "full_name"],
} as const satisfies Record<ImportKind, readonly string[]>;
export type Field = (typeof FIELDS)[ImportKind][number];
export type RawValues = Partial<Record<Field, string>>;

export const LOCK_REASONS = ["identity", "health", "note", "finance"] as const;
export type LockReason = (typeof LOCK_REASONS)[number];
export type MatchState = "exact" | "suggested" | "chosen" | "unknown" | "locked";
/** `suggested` waits for the user's yes; `locked` can never be given a field. */
export interface ColumnMatch { index: number; header: string; state: MatchState; field: Field | null; lock: LockReason | null }

/** More about an issue. `PHONE_SHORTENED` has a text of its own beside PHONE_INVALID. */
export type IssueHint = "PHONE_SHORTENED";
/** `otherRow`: the earlier row of the file that this one repeats. */
export interface RowIssue { code: RowCode; field: string | null; otherRow?: number; hint?: IssueHint }
export interface PreparedRow {
  row: number;
  /** What the cells say (mapped columns only), for the table and the result file. */
  raw: RawValues;
  /** What would be sent. */
  values: WireValues;
  status: RowStatus;
  issues: readonly RowIssue[];
  warnings: readonly ImportWarning[];
  matchId: string | null;
  /** A manager's invitation is confirmed one by one (§4.4). */
  needsApproval: boolean;
  /** The bed comes with the structure of the same file; the row is created after it. */
  needsStructure: boolean;
}
