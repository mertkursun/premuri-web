import type { ImportKind } from "../../services/importContract";
import { BED_WORD, isPlainPhone, lockOf, recognise, ROOM_WORD } from "./columnDictionary";
import { MAX_HEADER_ROW } from "./limits";
import { hasNationalId, importFold, words } from "./normalize";
import { FIELDS, type Cell, type ColumnMatch, type Field, type SheetTable } from "./types";

type Rows = SheetTable["rows"];

/** The row with the most known headers, as an index; `null` = none was recognised, the user points at it. */
export function findHeaderRow(kind: ImportKind, rows: Rows): number | null {
  const scores = rows.slice(0, MAX_HEADER_ROW).map((row) => row.filter((cell) => cell !== null && (lockOf(cell) !== null || recognise(kind, cell)?.isExact === true)).length);
  const best = Math.max(0, ...scores);
  return best === 0 ? null : scores.indexOf(best);
}

/** A column without a telling header that is full of identity numbers is closed as well. */
function looksLikeIds(rows: Rows, index: number): boolean {
  const cells = rows.flatMap((row) => row[index] ?? []);
  return cells.length > 0 && cells.filter(hasNationalId).length * 2 > cells.length;
}

/** "Yakını | Yakınlık | Telefon": a bare phone column belongs to the relative named before it. */
function withPlainPhones(columns: readonly ColumnMatch[], kind: ImportKind): ColumnMatch[] {
  if (kind !== "residents" && kind !== "patients") return [...columns];
  return columns.reduce<ColumnMatch[]>((done, column) => {
    const owner = column.state === "unknown" && isPlainPhone(column.header) ? done.findLast((other) => other.field === "contact1_name" || other.field === "contact2_name")?.field : undefined;
    const field: Field | null = owner === "contact1_name" ? "contact1_phone" : owner === "contact2_name" ? "contact2_phone" : null;
    const isTaken = field !== null && [...done, ...columns].some((other) => other.field === field);
    return [...done, field && !isTaken ? { ...column, field, state: "suggested" } : column];
  }, []);
}

/** A lone "Ad" column holds the whole name. */
function withLoneName(columns: readonly ColumnMatch[]): ColumnMatch[] {
  const has = (field: Field) => columns.some((column) => column.field === field);
  if (!has("first_name") || has("last_name") || has("full_name")) return [...columns];
  return columns.map((column) => (column.field === "first_name" ? { ...column, field: "full_name", state: "suggested" } : column));
}

/** First pass over the headers. Exact names are given out first, then suggestions; a field goes to one column only. */
export function mapColumns(kind: ImportKind, rows: Rows, headerRow: number): ColumnMatch[] {
  const headers = rows[headerRow] ?? [];
  const data = rows.slice(headerRow + 1);
  const width = Math.max(headers.length, ...data.map((row) => row.length));
  const base = Array.from({ length: width }, (_, index) => {
    const header = headers[index] ?? "";
    const lock = lockOf(header) ?? (recognise(kind, header) === null && looksLikeIds(data, index) ? "identity" : null);
    return { index, header, lock, known: lock ? null : recognise(kind, header) };
  });
  const give = (isExact: boolean, taken: ReadonlyMap<Field, number>) =>
    base.reduce((given, { index, known }) => (known && known.isExact === isExact && !given.has(known.field) ? new Map([...given, [known.field, index]]) : given), new Map(taken));
  const owners = give(false, give(true, new Map()));
  const columns = base.map(({ index, header, lock, known }): ColumnMatch => {
    if (lock) return { index, header, state: "locked", field: null, lock };
    if (known && owners.get(known.field) === index) return { index, header, state: known.isExact ? "exact" : "suggested", field: known.field, lock: null };
    return { index, header, state: "unknown", field: null, lock: null };
  });
  return withLoneName(withPlainPhones(columns, kind));
}

/** The user's choice. A locked column stays locked, a field of another kind is ignored, and the field leaves its old column. */
export function assignColumn(kind: ImportKind, columns: readonly ColumnMatch[], index: number, field: Field | null): ColumnMatch[] {
  const target = columns.find((column) => column.index === index);
  if (!target || target.state === "locked" || (field !== null && !(FIELDS[kind] as readonly Field[]).includes(field))) return [...columns];
  return columns.map((column) => {
    if (column.index === index) return { ...column, field, state: field === null ? "unknown" : "chosen" };
    return field !== null && column.field === field ? { ...column, field: null, state: "unknown" } : column;
  });
}
export const confirmSuggestions = (columns: readonly ColumnMatch[]): ColumnMatch[] => columns.map((column) => (column.state === "suggested" ? { ...column, state: "chosen" } : column));

/** `anyOf`: one of these fields is still needed. `conflict`: these two say the same thing twice. */
export type MappingIssue = { type: "missing"; anyOf: readonly Field[] } | { type: "conflict"; fields: readonly Field[] } | { type: "unconfirmed"; columns: readonly number[] };
/** What a list cannot do without; also shown before a file is chosen. */
export const NEEDED: Record<ImportKind, readonly (readonly Field[])[]> = {
  structure: [["unit"]],
  residents: [["full_name", "first_name"]],
  patients: [["full_name", "first_name"]],
  contacts: [["person_ref", "person_name"], ["contact_name"]],
  staff: [["email"]],
};
const CONFLICTS: readonly (readonly [Field, Field])[] = [["full_name", "first_name"], ["full_name", "last_name"], ["bed", "bed_count"]];

/** Empty when the next step may open. */
export function mappingIssues(kind: ImportKind, columns: readonly ColumnMatch[]): MappingIssue[] {
  const mapped = new Set(columns.flatMap((column) => column.field ?? []));
  const needed = [...NEEDED[kind], ...(mapped.has("bed") || mapped.has("bed_count") || mapped.has("room_capacity") ? [["room"] as const] : [])];
  const open = columns.filter((column) => column.state === "suggested").map((column) => column.index);
  return [
    ...needed.filter((fields) => !fields.some((field) => mapped.has(field))).map((anyOf): MappingIssue => ({ type: "missing", anyOf })),
    ...CONFLICTS.filter((pair) => pair.every((field) => mapped.has(field))).map((fields): MappingIssue => ({ type: "conflict", fields })),
    ...(open.length > 0 ? [{ type: "unconfirmed" as const, columns: open }] : []),
  ];
}

/** Empties the locked columns. The wizard keeps only what this returns, so a forbidden value is gone before the preview. */
export function withoutLocked(rows: Rows, columns: readonly ColumnMatch[], headerRow: number): readonly (readonly Cell[])[] {
  const locked = new Set(columns.filter((column) => column.state === "locked").map((column) => column.index));
  if (locked.size === 0) return rows;
  return rows.map((row, at) => (at <= headerRow ? row : row.map((cell, index) => (locked.has(index) ? null : cell))));
}

/** Lists printed page by page repeat their header; such a line is no person. */
export const isRepeatedHeader = (row: readonly Cell[], header: readonly Cell[]): boolean =>
  row.length > 0 && header.every((cell, index) => importFold(cell ?? "") === importFold(row[index] ?? ""));

/** Something to tell the user about the columns; it stops nothing. Text: `consoleImport:mapHints.<CODE>`. */
export const MAP_HINTS = ["JOINED_ROOM_BED"] as const;
export interface MapHint { code: (typeof MAP_HINTS)[number]; column: number }
const JOINED = /^[\p{L}\d]{1,6} ?[-/] ?(\p{L}|\d{1,2})$/u;

/** "101-A" in the room column and no bed column: room and bed share a cell. v1 does not split them (design §8.3). */
export function mapHints(columns: readonly ColumnMatch[], rows: Rows, headerRow: number): MapHint[] {
  if (columns.some((column) => column.field === "bed" || column.field === "bed_count")) return [];
  return columns.flatMap(({ index, header, field, state }): MapHint[] => {
    const known = words(header);
    if (state === "locked" || field !== "room") return [];
    const isBoth = known.some((word) => ROOM_WORD.test(word)) && known.some((word) => BED_WORD.test(word));
    const cells = rows.slice(headerRow + 1).flatMap((row) => row[index] ?? []);
    return isBoth || (cells.length > 0 && cells.filter((cell) => JOINED.test(cell)).length * 2 > cells.length) ? [{ code: "JOINED_ROOM_BED", column: index }] : [];
  });
}
