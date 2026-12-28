import { useQueryClient } from "@tanstack/react-query";
import { useRef, type Dispatch } from "react";
import { fingerprintOf } from "../../lib/import/fingerprint";
import { checkAll, runImport } from "../../lib/import/run";
import type { WizardAction, WizardState } from "../../lib/import/wizard";
import { applyRows, checkRows, finishImport, startImport } from "../../services/import";
import type { ImportKind, RowResult, WireRow } from "../../services/importContract";
import { keys } from "../queryKeys";

interface Part { kind: ImportKind; clientKey: string; rows: readonly WireRow[] }
type Known = readonly ReadonlyMap<number, RowResult>[];

const withoutPlace = (row: WireRow): WireRow => ({ ...row, values: Object.fromEntries(Object.entries(row.values).filter(([key]) => key !== "unit" && key !== "room" && key !== "bed")) });

/**
 * Sends what was approved, part after part. The rows wait here, not in the wizard's state: after a stop the same rows go
 * out under the same keys, so nothing is created twice.
 */
export function useImportRun(orgId: string, state: WizardState, dispatch: Dispatch<WizardAction>) {
  const client = useQueryClient();
  const parts = useRef<readonly Part[]>([]);
  const stopAsked = useRef(false);
  const { source, facilityId } = state;
  const sheet = source?.sheets[state.sheet]?.name ?? "";

  /** Rows whose bed did not come into being. The register is asked; a failed answer leaves the rows as they are and the server refuses them one by one. */
  const bedlessOf = async (part: Part | undefined): Promise<ReadonlySet<number>> => {
    const placed = part?.kind === "residents" ? part.rows.filter((row) => row.decision === "create" && row.values.bed !== undefined) : [];
    if (!part || placed.length === 0) return new Set();
    const { checked } = await checkAll(placed, (rows) => checkRows(orgId, part.kind, facilityId, rows), () => {});
    return new Set([...checked.values()].filter((row) => row.code === "BED_NOT_FOUND").map((row) => row.row));
  };

  const send = async (from: number, known: Known, batchKey: string) => {
    if (!source) return;
    stopAsked.current = false;
    for (let index = from; index < parts.current.length; index += 1) {
      const part = parts.current[index] as Part;
      const fingerprint = await fingerprintOf(source.bytes, sheet, part.kind, facilityId);
      const outcome = await runImport(
        { args: { orgId, kind: part.kind, facilityId, fingerprint, clientKey: part.clientKey, batchKey }, rows: part.rows, known: known[index] },
        { start: startImport, apply: applyRows, finish: finishImport },
        ({ importId, results, done }) => dispatch({ type: "progress", part: index, importId, results, done }),
        () => stopAsked.current,
      );
      const hasGaps = part.kind === "structure" && [...outcome.results.values()].some((result) => result.status === "error");
      const bedless = outcome.isFinished && hasGaps ? await bedlessOf(parts.current[index + 1]) : new Set<number>();
      parts.current = parts.current.map((item, at) => (at === index + 1 && bedless.size > 0 ? { ...item, rows: item.rows.map((row) => (bedless.has(row.row) ? withoutPlace(row) : row)) } : item));
      dispatch({ type: "partEnded", part: index, isFinished: outcome.isFinished, error: outcome.error, ...(bedless.size > 0 ? { bedless: bedless.size } : {}) });
      if (!outcome.isFinished || bedless.size > 0) break;
    }
    void client.invalidateQueries({ queryKey: keys.org(orgId) });
  };

  const start = (list: readonly { kind: ImportKind; rows: readonly WireRow[] }[]) => {
    const batchKey = state.session.batchKey ?? crypto.randomUUID();
    parts.current = list.map((part) => ({ ...part, clientKey: crypto.randomUUID() }));
    dispatch({ type: "run", batchKey, parts: parts.current.map(({ kind, clientKey, rows }) => ({ kind, clientKey, total: rows.length })) });
    void send(0, [], batchKey);
  };
  const resume = () => {
    if (!state.run) return;
    const from = state.run.parts.findIndex((part) => !part.isFinished);
    dispatch({ type: "resume" });
    void send(Math.max(0, from), state.run.parts.map((part) => part.results), state.run.batchKey);
  };
  /** The part on its way is finished first; then the run stops by itself. */
  const stop = () => {
    stopAsked.current = true;
  };
  return { start, resume, stop };
}
