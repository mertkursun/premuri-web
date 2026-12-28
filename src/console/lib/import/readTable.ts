import readXlsxFile from "read-excel-file/universal-single-thread";
import { MAX_IMPORT_ROWS } from "../../services/importContract";
import { readDelimited } from "./csvRead";
import { decodeText } from "./encoding";
import { MAX_CELL_CHARS, MAX_COLUMNS, MAX_FILE_BYTES, MAX_HEADER_ROW, MAX_SHEETS } from "./limits";
import { cleanText } from "./normalize";
import { FileError, type Cell, type SheetTable } from "./types";
import { rebuildWorkbook } from "./zipGuard";

/** Runs inside the worker only: this file brings the spreadsheet reader with it. */

/** The lowest row that may hold a value: a title above the header, and a few blank rows between groups, are normal. */
const MAX_ROW = MAX_IMPORT_ROWS + MAX_HEADER_ROW + 500;
const OLD_EXCEL = [0xd0, 0xcf, 0x11, 0xe0];
const ZIP = [0x50, 0x4b, 0x03, 0x04];
const startsWith = (bytes: Uint8Array, signature: readonly number[]): boolean => signature.every((byte, index) => bytes[index] === byte);

/** Excel's own error values, in English and Turkish, say nothing. */
const CELL_ERROR = /^#(N\/A|REF!|VALUE!|DIV\/0!|NAME\?|NUM!|NULL!|SPILL!|CALC!|YOK|BAŞV!|DEĞER!|SAYI\/0!|AD\?|SAYI!|BOŞ!|TAŞMA!)$/;
/** `toCsv` puts an apostrophe before text that a spreadsheet would run; a file made here is read back without it. */
const GUARD = /^'(?=[=+\-@\uFF1D\uFF0B\uFF0D\uFF20])/;

function toCell(value: unknown): Cell {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  const text = cleanText(String(value)).replace(GUARD, "");
  if (text === "" || CELL_ERROR.test(text)) return null;
  /* One character over the limit is kept: every field is shorter, so a long cell is reported and never cut in silence. */
  return text.slice(0, MAX_CELL_CHARS + 1);
}

function trimRow(row: readonly unknown[]): Cell[] {
  const cells = row.map(toCell);
  return cells.slice(0, cells.findLastIndex((cell) => cell !== null) + 1);
}

function toSheet(name: string, source: readonly (readonly unknown[])[]): SheetTable {
  const all = source.map(trimRow);
  const rows = all.slice(0, all.findLastIndex((row) => row.length > 0) + 1);
  const filled = rows.filter((row) => row.length > 0).length;
  const width = rows.reduce((widest, row) => Math.max(widest, row.length), 0);
  if (rows.length > MAX_ROW || filled > MAX_IMPORT_ROWS + MAX_HEADER_ROW) return { name, rows: [], issue: "FILE_TOO_MANY_ROWS", count: Math.max(filled, MAX_IMPORT_ROWS + 1) };
  if (width > MAX_COLUMNS) return { name, rows: [], issue: "FILE_TOO_MANY_COLUMNS", count: width };
  return { name, rows, issue: null };
}

async function readWorkbook(bytes: Uint8Array): Promise<SheetTable[]> {
  const safe = rebuildWorkbook(bytes, MAX_ROW);
  if (safe.sheetCount === 0) throw new FileError("FILE_TYPE");
  if (safe.sheetCount > MAX_SHEETS) throw new FileError("FILE_TOO_MANY_SHEETS");
  try {
    /* Formulas are not run: the reader takes the value the spreadsheet program saved with the cell. */
    const sheets = await readXlsxFile(safe.bytes);
    return sheets.map(({ sheet, data }) => {
      const first = data[0]?.[0];
      const known = safe.issueOf(typeof first === "string" ? first : null);
      return known ? { name: sheet, rows: [], ...known } : toSheet(sheet, data);
    });
  } catch {
    throw new FileError("FILE_UNREADABLE");
  }
}

/** Sheets without a value are left out; when nothing usable remains, the reason is the file's. */
function usable(sheets: readonly SheetTable[]): SheetTable[] {
  const kept = sheets.filter((sheet) => sheet.issue !== null || sheet.rows.length > 0);
  if (kept.length === 0) throw new FileError("FILE_EMPTY");
  const [first] = kept;
  if (first?.issue && kept.every((sheet) => sheet.issue !== null)) throw new FileError(first.issue, first.count);
  return kept;
}

export function readText(text: string): SheetTable[] {
  return usable([toSheet("", readDelimited(text))]);
}

/** The content decides what a file is, not its name. */
export async function readTable(bytes: Uint8Array): Promise<SheetTable[]> {
  if (bytes.length === 0) throw new FileError("FILE_EMPTY");
  if (bytes.length > MAX_FILE_BYTES) throw new FileError("FILE_TOO_LARGE", bytes.length);
  if (startsWith(bytes, OLD_EXCEL)) throw new FileError("FILE_OLD_FORMAT");
  return startsWith(bytes, ZIP) ? usable(await readWorkbook(bytes)) : readText(decodeText(bytes));
}
