import type { ImportKind, RowResult } from "../../services/importContract";
import { toCsv, type CsvSeparator } from "../csv";
import { issueText, type TextRef } from "./issueText";
import { FIELDS, type PreparedRow } from "./types";

export interface ResultCsvInput {
  kind: ImportKind;
  rows: readonly PreparedRow[];
  results: ReadonlyMap<number, RowResult>;
  separator: CsvSeparator;
  /** `t` of the `consoleImport` texts. */
  text: (ref: TextRef) => string;
}

/**
 * The result file, made of the rows in memory: number, the mapped cells as they stand after the corrections, outcome,
 * reason. Locked columns were never kept, so they cannot be here. `toCsv` turns a cell that starts a formula into text.
 */
export function resultCsv({ kind, rows, results, separator, text }: ResultCsvInput): string {
  const say = (key: string) => text({ keys: [key], values: {} });
  const fields = FIELDS[kind].filter((field) => rows.some((row) => row.raw[field] !== undefined));
  const header = [say("resultFile.row"), ...fields.map((field) => say(`fields.${field}`)), say("resultFile.status"), say("resultFile.reason")];
  const lines = rows.map((row) => {
    const result = results.get(row.row);
    /* A row the server refused says why itself; a row that never left says what the preview said. */
    const issues = result ? (result.code ? [{ code: result.code, field: null }] : []) : row.issues;
    return [row.row, ...fields.map((field) => row.raw[field] ?? null), say(`resultStatus.${result?.status ?? "notSent"}`), issues.map((issue) => text(issueText(issue))).join(" ")];
  });
  return toCsv(header, lines, separator);
}
