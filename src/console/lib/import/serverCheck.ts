import type { CheckedRow, RowDecision, RowStatus, WireRow } from "../../services/importContract";
import type { PreparedRow } from "./types";

/** What the user decided in the preview. */
export interface Choices {
  /** Similar rows only; without a word they are skipped. */
  decisions: Readonly<Record<number, RowDecision>>;
  /** Managers confirmed one by one. */
  approved: ReadonlySet<number>;
  /** Rows taken out of the import. */
  excluded: ReadonlySet<number>;
}
const WEIGHT: Record<RowStatus, number> = { ready: 0, similar: 1, exists: 2, error: 3 };

/** The stricter of the two answers stands: the browser knows the file, the server knows the register. */
export function withServerCheck(rows: readonly PreparedRow[], checked: ReadonlyMap<number, CheckedRow>): PreparedRow[] {
  return rows.map((row) => {
    const answer = checked.get(row.row);
    if (!answer || row.status === "error") return row;
    const isStricter = WEIGHT[answer.status] >= WEIGHT[row.status];
    return {
      ...row,
      status: isStricter ? answer.status : row.status,
      issues: answer.code && isStricter ? [...row.issues.filter((item) => item.code !== answer.code), { code: answer.code, field: answer.field, ...(answer.matchRow === null ? {} : { otherRow: answer.matchRow }) }] : row.issues,
      warnings: [...new Set([...row.warnings, ...answer.warnings])],
      matchId: answer.matchId,
      needsStructure: answer.needsStructure,
    };
  });
}

/** For `org_import_check`: what the browser found fine. Rows with an error of their own are sent nowhere. */
export const toCheck = (rows: readonly PreparedRow[]): WireRow[] => rows.filter((row) => row.status !== "error").map(({ row, values }) => ({ row, decision: "create", values }));

const isHeldBack = (row: PreparedRow, { approved, excluded }: Choices): boolean => excluded.has(row.row) || (row.needsApproval && !approved.has(row.row));

/**
 * For `org_import_apply`. A similar row is created only on the user's word; it and an existing row are still sent, as
 * "skip", so that the report accounts for them. Errors, rows taken out and managers nobody approved stay behind.
 */
export const toApply = (rows: readonly PreparedRow[], choices: Choices): WireRow[] =>
  rows
    .filter((row) => row.status !== "error" && !isHeldBack(row, choices))
    .map(({ row, values, status }) => ({ row, values, decision: status === "ready" || (status === "similar" && choices.decisions[row] === "create") ? "create" : "skip" }));

/** `create + skip + error + left` is every row of the file. */
export interface RowTotals { create: number; skip: number; error: number; left: number }
export function totalsOf(rows: readonly PreparedRow[], choices: Choices): RowTotals {
  const sent = toApply(rows, choices);
  const create = sent.filter((row) => row.decision === "create").length;
  const error = rows.filter((row) => row.status === "error" && !choices.excluded.has(row.row)).length;
  return { create, skip: sent.length - create, error, left: rows.length - sent.length - error };
}
