import type { ImportKind } from "../../services/importContract";
import { crossCheck } from "./crossCheck";
import { isRepeatedHeader } from "./mapColumns";
import { cleanText, hasNationalId, toPhone } from "./normalize";
import { checkRow, type ImportContext } from "./rowRules";
import type { ColumnMatch, Field, PreparedRow, RawValues, SheetTable } from "./types";

/** Cells the user corrected in the preview: row number → field → text ("" = left blank). */
export type Edits = Readonly<Record<number, RawValues>>;
export interface PrepareInput { kind: ImportKind; rows: SheetTable["rows"]; headerRow: number; columns: readonly ColumnMatch[]; edits: Edits; context: ImportContext }

interface RawRow { row: number; raw: RawValues }
const PHONES: readonly Field[] = ["phone", "contact1_phone", "contact2_phone"];

/** An identity number typed into any mapped cell stops the row, and its values are not even prepared. A valid phone is a phone. */
function prepareRow(kind: ImportKind, { row, raw }: RawRow, context: ImportContext): PreparedRow {
  const base = { row, raw, matchId: null, needsStructure: false };
  const isPhone = (field: Field) => PHONES.includes(field) && toPhone(raw[field] ?? "", context.country) !== null;
  const carriers = (Object.keys(raw) as Field[]).filter((field) => hasNationalId(raw[field] ?? "") && !isPhone(field));
  if (carriers.length > 0) return { ...base, values: {}, status: "error", issues: carriers.map((field) => ({ code: "NATIONAL_ID_FOUND", field })), warnings: [], needsApproval: false };
  const { values, issues, warnings, needsApproval = false } = checkRow(kind, raw, context);
  return { ...base, values, status: issues.length > 0 ? "error" : "ready", issues, warnings, needsApproval };
}

/** Mapped cells of one row, with the user's corrections on top. Empty cells leave no key. */
function readRaw(cells: readonly (string | null)[], columns: readonly ColumnMatch[], edits: RawValues): RawValues {
  const mapped = Object.fromEntries(columns.flatMap(({ field, index, state }) => (field && state !== "locked" ? [[field, cells[index] ?? ""]] : [])));
  const corrected = Object.fromEntries(Object.entries(edits).map(([field, value]) => [field, cleanText(value ?? "")]));
  return Object.fromEntries(Object.entries({ ...mapped, ...corrected }).filter(([, value]) => value !== ""));
}

/**
 * Merged cells: a unit or room written once stands for the rows below it. Only in a structure list, and only where the
 * row names something inside that unit or room; a resident without a room is a resident without a room.
 */
function fillDown(rows: readonly RawRow[]): RawRow[] {
  let above: RawValues = {};
  return rows.map(({ row, raw }) => {
    const isInRoom = raw.bed !== undefined || raw.bed_count !== undefined;
    const isInUnit = isInRoom || raw.room !== undefined;
    const unit = raw.unit ?? (isInUnit ? above.unit : undefined);
    const room = raw.room ?? (isInRoom && unit === above.unit ? above.room : undefined);
    const filled: RawValues = { ...raw, ...(unit === undefined ? {} : { unit }), ...(room === undefined ? {} : { room }) };
    above = filled;
    return { row, raw: filled };
  });
}

/** Every data row of the sheet, checked against the rules and against the other rows. The server's answer comes on top. */
export function prepareRows({ kind, rows, headerRow, columns, edits, context }: PrepareInput): PreparedRow[] {
  const header = rows[headerRow] ?? [];
  const read = rows.slice(headerRow + 1).flatMap((cells, at): RawRow[] => {
    const row = headerRow + at + 2;
    const raw = isRepeatedHeader(cells, header) ? {} : readRaw(cells, columns, edits[row] ?? {});
    return Object.keys(raw).length === 0 ? [] : [{ row, raw }];
  });
  return prepareRaw(kind, kind === "structure" ? fillDown(read) : read, context);
}

/** The same for rows that do not come straight from a sheet (the structure inside a resident list). */
export const prepareRaw = (kind: ImportKind, rows: readonly RawRow[], context: ImportContext): PreparedRow[] => crossCheck(kind, rows.map((row) => prepareRow(kind, row, context)));
