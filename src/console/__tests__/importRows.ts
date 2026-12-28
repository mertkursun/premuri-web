import { mapColumns, confirmSuggestions } from "../lib/import/mapColumns";
import type { ImportContext } from "../lib/import/rowRules";
import { prepareRows, type Edits } from "../lib/import/validateRow";
import type { ImportKind } from "../services/importContract";

/** Rows as a test writes them: header first. The row number of `rows[1]` is 2, as in a spreadsheet. */
export const HOME: ImportContext = { country: "TR", thisYear: 2026, facilityKind: null, unitServices: {}, defaultRole: "caregiver" };
export const REST_HOME: ImportContext = { ...HOME, facilityKind: "rest_home" };
export const CARE_CENTER: ImportContext = { ...HOME, facilityKind: "care_center" };
export const MIXED: ImportContext = { ...HOME, facilityKind: "mixed" };

export function prepare(kind: ImportKind, rows: readonly (readonly (string | null)[])[], context: ImportContext = HOME, edits: Edits = {}) {
  return prepareRows({ kind, rows, headerRow: 0, columns: confirmSuggestions(mapColumns(kind, rows, 0)), edits, context });
}
export const problems = (rows: ReturnType<typeof prepare>) => rows.map((row) => [row.row, row.status, row.issues.map((issue) => `${issue.code}:${issue.field}${issue.otherRow ? `@${issue.otherRow}` : ""}`).join(" ")]);
