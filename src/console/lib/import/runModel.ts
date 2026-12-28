import type { ResultStatus, RowResult } from "../../services/importContract";
import type { OrgError } from "../../services/errors";
import type { PreparedRow } from "./types";
import type { RunPart, RunState, WizardState } from "./wizard";

/** What the run and result screens read from the state. Pure. */
export const currentPart = ({ parts }: RunState): RunPart | undefined => parts.find((part) => !part.isFinished) ?? parts.at(-1);

/** What may pass when it is tried again, on this page; anything else ends the run and the partial result says why. */
export type StopKind = "lost" | "busy" | "daily" | "final";
export function stopKind(error: OrgError): StopKind {
  if (error.code === "ORG_BUSY") return "busy";
  if (error.code === "IMPORT_DAILY_LIMIT") return "daily";
  /* No database code: the answer never came. */
  return error.code === "UNKNOWN" && error.dbCode === null && !("facilityCode" in error && error.facilityCode !== null) ? "lost" : "final";
}

/** Below this the bar would only jump from 0 to 100: the stages are listed instead (design §8.6). */
export const SMALL_RUN = 200;

export interface Outcome { all: ReadonlyMap<number, RowResult>; counts: Record<ResultStatus, number>; waiting: number; left: PreparedRow[] }
/** Every row of the list against what the server said of it, earlier imports of the same file included. */
export function outcomeOf({ kind, run, session }: Pick<WizardState, "kind" | "run" | "session">, rows: readonly PreparedRow[]): Outcome {
  const own = run?.parts.filter((part) => part.kind === kind) ?? [];
  const all = new Map([...session.settled, ...own.flatMap((part) => [...part.results])]);
  const counts = [...all.values()].reduce((sum, { status }) => ({ ...sum, [status]: sum[status] + 1 }), { created: 0, exists: 0, skipped: 0, error: 0 });
  const isEnded = own.every((part) => part.isFinished);
  const waiting = isEnded ? 0 : own.reduce((sum, part) => sum + part.total - part.done, 0);
  const left = rows.filter((row) => !["created", "exists"].includes(all.get(row.row)?.status ?? ""));
  return { all, counts, waiting, left };
}
