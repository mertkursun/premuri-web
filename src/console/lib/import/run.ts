import { APPLY_CHUNK, CHECK_CHUNK, type ApplyReply, type CheckReply, type CheckedRow, type FacilityCapacity, type ImportCounts, type RowResult, type StartArgs, type StartReply, type WireRow } from "../../services/importContract";
import type { OrgError } from "../../services/errors";
import type { OrgResult } from "../../services/orgSession";

/** Sending a list in parts, one after the other (the server holds one lock per organisation). Pure but for the calls it is given. */
export function chunksOf<T>(items: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size));
}

export interface CheckOutcome { checked: ReadonlyMap<number, CheckedRow>; capacity: FacilityCapacity | null; error: OrgError | null }
/** Asks about every row. After a failure the rows already answered stay, so "try again" sends only the rest. */
export async function checkAll(rows: readonly WireRow[], check: (rows: readonly WireRow[]) => Promise<OrgResult<CheckReply>>, onProgress: (checked: ReadonlyMap<number, CheckedRow>, capacity: FacilityCapacity | null) => void, known: ReadonlyMap<number, CheckedRow> = new Map(), shouldStop: () => boolean = () => false): Promise<CheckOutcome> {
  let checked = known;
  let capacity: FacilityCapacity | null = null;
  for (const chunk of chunksOf(rows.filter((row) => !known.has(row.row)), CHECK_CHUNK)) {
    if (shouldStop()) break;
    const reply = await check(chunk);
    if (!reply.ok) return { checked, capacity, error: reply.error };
    checked = new Map([...checked, ...reply.data.rows.map((row) => [row.row, row] as const)]);
    capacity = reply.data.capacity ?? capacity;
    onProgress(checked, capacity);
  }
  return { checked, capacity, error: null };
}

export interface RunCalls {
  start: (args: StartArgs) => Promise<OrgResult<StartReply>>;
  apply: (importId: string, rows: readonly WireRow[]) => Promise<OrgResult<ApplyReply>>;
  finish: (importId: string) => Promise<OrgResult<ImportCounts>>;
}
export interface RunInput {
  /** `clientKey` is made once per approved import and kept for every retry: the server answers with the same record. */
  args: Omit<StartArgs, "rowTotal">;
  rows: readonly WireRow[];
  /** What earlier tries of this session brought back. */
  known?: ReadonlyMap<number, RowResult>;
}
export interface RunProgress { importId: string; results: ReadonlyMap<number, RowResult>; done: number; total: number }
export interface RunOutcome {
  importId: string | null;
  results: ReadonlyMap<number, RowResult>;
  /** Rows an earlier session had settled; their result is in the report, not here. */
  doneBefore: readonly number[];
  finishedBefore: string | null;
  isFinished: boolean;
  /** Why it stopped before the end; null when it finished or the user stopped it. */
  error: OrgError | null;
}

/**
 * Starts (or takes up) an import, sends what is not settled and closes it. Calling it again with the same input is the
 * way to continue: settled rows are skipped here, and the server would only repeat its answer for them.
 */
export async function runImport({ args, rows, known = new Map() }: RunInput, calls: RunCalls, onProgress: (progress: RunProgress) => void = () => {}, shouldStop: () => boolean = () => false): Promise<RunOutcome> {
  const started = await calls.start({ ...args, rowTotal: rows.length });
  const base = { importId: null, results: known, doneBefore: [], finishedBefore: null, isFinished: false, error: null };
  if (!started.ok) return { ...base, error: started.error };
  const { importId, doneRows, finishedBefore } = started.data;
  const settled = new Set([...doneRows, ...[...known.values()].filter((result) => result.status !== "error").map((result) => result.row)]);
  const waiting = rows.filter((row) => !settled.has(row.row));
  let results: ReadonlyMap<number, RowResult> = known;
  let done = rows.length - waiting.length;
  const outcome = (rest: Partial<RunOutcome>): RunOutcome => ({ ...base, importId, finishedBefore, doneBefore: doneRows.filter((row) => !results.has(row)), results, ...rest });
  onProgress({ importId, results, done, total: rows.length });
  for (const chunk of chunksOf(waiting, APPLY_CHUNK[args.kind])) {
    if (shouldStop()) return outcome({});
    const reply = await calls.apply(importId, chunk);
    if (!reply.ok) return outcome({ error: reply.error });
    results = new Map([...results, ...reply.data.rows.map((row) => [row.row, row] as const)]);
    done += chunk.length;
    onProgress({ importId, results, done, total: rows.length });
  }
  const finished = await calls.finish(importId);
  /* The answer to an earlier `finish` was lost: the import is closed and that is what was wanted. */
  if (!finished.ok && !(finished.error.code === "IMPORT_CLOSED" && waiting.length === 0)) return outcome({ error: finished.error });
  return outcome({ isFinished: true });
}
