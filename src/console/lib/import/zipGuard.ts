import { Unzip, UnzipInflate, zipSync } from "fflate";
import { MAX_COLUMNS, MAX_UNPACKED_BYTES, MAX_ZIP_ENTRIES, MAX_ZIP_RATIO, RATIO_FLOOR_BYTES } from "./limits";
import { FileError, type SheetIssue } from "./types";

/** Small enough that one step can never unpack more than about 16 MB before the limit is looked at again. */
const STEP_BYTES = 16 * 1024;
/** The parts a table is made of. Pictures, charts, comments and macros are never unpacked. */
const NEEDED = /^(\[Content_Types\]\.xml|_rels\/\.rels|xl\/(_rels\/)?[^/]+\.(xml|rels)|xl\/worksheets\/[^/]+\.xml)$/i;
const NOT_NEEDED = /^xl\/(calcChain|metadata|persons)/i;
const SHEET = /^xl\/worksheets\/[^/]+\.xml$/i;

const join = (parts: readonly Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  parts.reduce((offset, part) => {
    out.set(part, offset);
    return offset + part.length;
  }, 0);
  return out;
};

/** Unpacks the needed parts, counting the bytes that really come out (what the file says about itself is not believed). */
export function unpackSafely(bytes: Uint8Array): Map<string, Uint8Array> {
  const parts = new Map<string, Uint8Array[]>();
  let failure: FileError | null = null;
  let entries = 0;
  let unpacked = 0;
  const fail = (error: FileError) => {
    failure ??= error;
  };
  const unzip = new Unzip((file) => {
    entries += 1;
    if (entries > MAX_ZIP_ENTRIES) return fail(new FileError("FILE_UNPACKED_TOO_LARGE"));
    if (failure || !NEEDED.test(file.name) || NOT_NEEDED.test(file.name)) return;
    /* Two parts of one name: different readers would see different files. */
    if (parts.has(file.name)) return fail(new FileError("FILE_UNSAFE"));
    const chunks: Uint8Array[] = [];
    parts.set(file.name, chunks);
    file.ondata = (error, chunk) => {
      if (error) return fail(new FileError("FILE_UNREADABLE"));
      if (failure) return;
      unpacked += chunk.length;
      const isBomb = unpacked > MAX_UNPACKED_BYTES || (unpacked > RATIO_FLOOR_BYTES && unpacked > bytes.length * MAX_ZIP_RATIO);
      if (isBomb) return fail(new FileError("FILE_UNPACKED_TOO_LARGE"));
      chunks.push(chunk);
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  try {
    for (let from = 0; from < bytes.length && !failure; from += STEP_BYTES) unzip.push(bytes.subarray(from, from + STEP_BYTES), from + STEP_BYTES >= bytes.length);
  } catch {
    fail(new FileError("FILE_UNREADABLE"));
  }
  if (failure) throw failure as FileError;
  return new Map([...parts].map(([name, chunks]) => [name, join(chunks)]));
}

const EMPTY_CELL = /<((?:\w+:)?)c\b(?=[^>]*\sr\s*=)[^>]*(?:\/>|>\s*<\/\1c\s*>)/g;
const EMPTY_ROW = /<((?:\w+:)?)row\b(?=[^>]*\sr\s*=)[^>]*(?:\/>|>\s*<\/\1row\s*>)/g;
const CELL_REF = /<(?:\w+:)?c\b[^>]*?\sr\s*=\s*["']\$?([A-Za-z]{1,3})\$?(\d+)/g;
const ROW_REF = /<(?:\w+:)?row\b[^>]*?\sr\s*=\s*["'](\d+)/g;
const columnNumber = (letters: string): number => [...letters.toUpperCase()].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0);

/**
 * Cells that carry only a format are dropped: one border drawn down to row 1,048,576 would otherwise become a million
 * rows. What is left beyond the limits is a sheet too large to read.
 */
export function trimSheet(xml: string, maxRow: number): { xml: string; issue: SheetIssue | null; count: number } {
  const trimmed = xml.replace(EMPTY_CELL, "").replace(EMPTY_ROW, "");
  let [lastRow, lastColumn] = [0, 0];
  for (const match of trimmed.matchAll(ROW_REF)) lastRow = Math.max(lastRow, Number(match[1]));
  for (const match of trimmed.matchAll(CELL_REF)) {
    lastRow = Math.max(lastRow, Number(match[2]));
    lastColumn = Math.max(lastColumn, columnNumber(match[1] ?? ""));
  }
  if (lastRow > maxRow) return { xml: trimmed, issue: "FILE_TOO_MANY_ROWS", count: lastRow };
  return lastColumn > MAX_COLUMNS ? { xml: trimmed, issue: "FILE_TOO_MANY_COLUMNS", count: lastColumn } : { xml: trimmed, issue: null, count: lastRow };
}

function decodeXml(bytes: Uint8Array): string {
  let xml: string;
  try {
    xml = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new FileError("FILE_UNREADABLE");
  }
  /* No spreadsheet program writes these; they are how XML is made to read other files or to grow without end. */
  if (/<!(DOCTYPE|ENTITY)/i.test(xml)) throw new FileError("FILE_UNSAFE");
  return xml;
}

export interface SafeWorkbook { bytes: Uint8Array; sheetCount: number; issueOf: (firstCell: string | null) => { issue: SheetIssue; count: number } | null }

/**
 * A new, uncompressed workbook made only of the parts that were measured and looked at; the reader never sees the
 * original. A sheet over the limits is replaced by one marked cell, so that the other sheets can still be used.
 */
export function rebuildWorkbook(bytes: Uint8Array, maxRow: number): SafeWorkbook {
  const mark = `limit-${crypto.randomUUID()}:`;
  const parts = [...unpackSafely(bytes)].map(([name, part]) => {
    const xml = decodeXml(part);
    if (!SHEET.test(name)) return [name, part] as const;
    const sheet = trimSheet(xml, maxRow);
    const safe = sheet.issue === null ? sheet.xml : `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>${mark}${sheet.issue}:${sheet.count}</t></is></c></row></sheetData></worksheet>`;
    return [name, new TextEncoder().encode(safe)] as const;
  });
  return {
    bytes: zipSync(Object.fromEntries(parts), { level: 0 }),
    sheetCount: parts.filter(([name]) => SHEET.test(name)).length,
    issueOf: (firstCell) => {
      if (!firstCell?.startsWith(mark)) return null;
      const [issue, count] = firstCell.slice(mark.length).split(":");
      return { issue: issue as SheetIssue, count: Number(count) };
    },
  };
}
