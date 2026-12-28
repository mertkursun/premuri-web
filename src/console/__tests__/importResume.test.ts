import { describe, expect, it, vi } from "vitest";
import { checkAll, runImport, type RunCalls } from "../lib/import/run";
import type { CheckedRow, WireRow } from "../services/importContract";
import { orgError, toOrgError } from "../services/errors";

/** A server that keeps its promise: a settled row is answered from its record and makes nothing. */
function server() {
  const state = { made: [] as number[], settled: new Map<number, "created" | "skipped">(), requests: [] as number[], failing: null as null | "before" | "after", isFinished: false };
  const calls: RunCalls = {
    start: async () => ({ ok: true, data: { importId: "i1", isResumed: state.settled.size > 0, doneRows: [...state.settled.keys()], finishedBefore: null } }),
    apply: async (_id, rows) => {
      state.requests.push(rows.length);
      const failing = state.failing;
      state.failing = null;
      if (failing === "before") return { ok: false, error: toOrgError(new Error("offline")) };
      for (const row of rows) {
        if (state.settled.has(row.row) || row.values.full_name === "bad") continue;
        if (row.decision === "create") state.made.push(row.row);
        state.settled.set(row.row, row.decision === "create" ? "created" : "skipped");
      }
      if (failing === "after") return { ok: false, error: toOrgError(new Error("answer lost")) };
      return { ok: true, data: { counts: {}, rows: rows.map((row) => ({ row: row.row, status: state.settled.get(row.row) ?? "error", code: state.settled.has(row.row) ? null : "INTERNAL", field: null, entityId: null, matchRow: null })) } };
    },
    finish: async () => {
      if (state.isFinished) return { ok: false, error: orgError("IMPORT_CLOSED") };
      state.isFinished = true;
      return { ok: true, data: {} };
    },
  };
  return { state, calls };
}
const rows = (count: number): WireRow[] => Array.from({ length: count }, (_, i) => ({ row: i + 2, decision: i % 10 === 9 ? "skip" : "create", values: { full_name: `Kişi ${i}` } }));
const args = { orgId: "o", kind: "residents" as const, facilityId: "f", fingerprint: "0".repeat(64), clientKey: "k", batchKey: "b" };

describe("runImport", () => {
  it("sends 100 at a time, in order, and reports after each part", async () => {
    const { state, calls } = server();
    const progress = vi.fn();
    const outcome = await runImport({ args, rows: rows(250) }, calls, progress);
    expect(state.requests).toEqual([100, 100, 50]);
    expect(progress.mock.calls.map(([step]) => step.done)).toEqual([0, 100, 200, 250]);
    expect(outcome).toMatchObject({ isFinished: true, error: null });
    expect(outcome.results.size).toBe(250);
  });

  it.each(["before", "after"] as const)("a connection lost %s the work makes nothing twice", async (failing) => {
    const { state, calls } = server();
    const input = { args, rows: rows(250) };
    const apply = calls.apply;
    let part = 0;
    calls.apply = (id, chunk) => {
      part += 1;
      if (part === 2) state.failing = failing;
      return apply(id, chunk);
    };
    const first = await runImport(input, calls);
    expect(first).toMatchObject({ isFinished: false, importId: "i1", error: { code: "UNKNOWN" } });
    const second = await runImport({ ...input, known: first.results }, calls);
    expect(second.isFinished).toBe(true);
    expect(state.made).toHaveLength(225);
    expect(new Set(state.made).size).toBe(225);
    /* A row the server had settled before its answer was lost is told apart, not lost. */
    expect(second.results.size + second.doneBefore.length).toBe(250);
  });

  it("continues after the page was closed, sends a corrected row again, stops when told", async () => {
    const { state, calls } = server();
    const list = rows(150).map((row) => (row.row === 5 ? { ...row, values: { full_name: "bad" } } : row));
    let isStopped = false;
    const stopped = await runImport({ args, rows: list }, calls, ({ done }) => { isStopped = done >= 100; }, () => isStopped);
    expect(stopped).toMatchObject({ isFinished: false, error: null });
    expect(stopped.results.get(5)).toMatchObject({ status: "error", code: "INTERNAL" });
    const later = await runImport({ args: { ...args, clientKey: "other" }, rows: rows(150) }, calls);
    expect(state.requests).toEqual([100, 51]);
    expect(later).toMatchObject({ isFinished: true });
    expect(later.doneBefore).toHaveLength(99);
  });

  it("takes a closed import for finished when nothing was left to send, and stops at a refusal", async () => {
    const { calls } = server();
    await runImport({ args, rows: rows(3) }, calls);
    expect(await runImport({ args, rows: rows(3) }, calls)).toMatchObject({ isFinished: true, error: null });
    calls.start = async () => ({ ok: false, error: orgError("ORG_CONTRACT_INACTIVE") });
    expect(await runImport({ args, rows: rows(3) }, calls)).toMatchObject({ importId: null, error: { code: "ORG_CONTRACT_INACTIVE" } });
  });
});

describe("checkAll", () => {
  it("asks 200 at a time and, after a failure, only about the rest", async () => {
    const asked: number[] = [];
    let isOffline = true;
    const check = async (part: readonly WireRow[]) => {
      asked.push(part.length);
      if (asked.length === 2 && isOffline) return { ok: false as const, error: toOrgError(null) };
      return { ok: true as const, data: { capacity: { licensed: 60, inUse: 10, adds: 0 }, missing: { units: [], rooms: [], beds: [] }, rows: part.map(({ row }): CheckedRow => ({ row, status: "ready", code: null, field: null, warnings: [], matchId: null, matchRow: null, needsStructure: false })) } };
    };
    const first = await checkAll(rows(450), check, () => {});
    expect(first).toMatchObject({ error: { code: "UNKNOWN" }, capacity: { licensed: 60, inUse: 10, adds: 0 } });
    isOffline = false;
    const second = await checkAll(rows(450), check, () => {}, first.checked);
    expect(asked).toEqual([200, 200, 200, 50]);
    expect(second.checked.size).toBe(450);
  });
});
