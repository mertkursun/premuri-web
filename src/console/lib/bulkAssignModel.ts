import type { BulkAssignResult, BulkSkip, BulkUnassignResult } from "../types/org";

/** Pure rules of the bulk assignment screen (DESIGN-CONSOLE §14.1). Every number shown comes from the server's answer. */
export const MAX_PAIRS = 500;
export type BulkMode = "assign" | "unassign";
export type BulkRun = BulkAssignResult | BulkUnassignResult;
export const isAssignRun = (run: BulkRun): run is BulkAssignResult => "assigned" in run;

/** Codes with their own label and advice; any other code gets the generic line. */
export const SKIP_KINDS = ["ORG_CONSENT_REQUIRED", "PLAN_LIMIT_CAREGIVERS", "ORG_MEMBER_IN_GROUP", "ORG_BUSY"] as const;
export type SkipKind = (typeof SKIP_KINDS)[number] | "OTHER";
export const skipKind = (code: string): SkipKind => SKIP_KINDS.find((known) => known === code) ?? "OTHER";
/** Somebody else was writing: nothing of the pair was done, so it may be sent again. */
export const isRetryable = (skip: BulkSkip): boolean => skip.code === "ORG_BUSY";

export type SelectionProblem = "empty" | "tooMany";
export function selectionProblem(members: number, patients: number): SelectionProblem | null {
  if (members === 0 || patients === 0) return "empty";
  return members * patients > MAX_PAIRS ? "tooMany" : null;
}

/** `done` = written (or to be written), `unchanged` = already as asked, `skipped` = left alone with a reason. */
export interface BulkCounts { total: number; done: number; unchanged: number; skipped: number; shifts: number }
export function countsOf(run: BulkRun): BulkCounts {
  const [done, unchanged, shifts] = isAssignRun(run) ? [run.assigned, run.already, 0] : [run.removed, run.notAssigned, run.shiftsCancelled];
  return { done, unchanged, shifts, skipped: run.skipped.length, total: done + unchanged + run.skipped.length };
}

export type ResultTone = "all" | "partial" | "none";
export function resultTone(counts: BulkCounts): ResultTone {
  if (counts.skipped === 0) return "all";
  return counts.done + counts.unchanged === 0 ? "none" : "partial";
}

/** The busy pairs as exact requests: one per group with only its own people, so no other pair is sent again. */
export function busyRequests(skipped: readonly BulkSkip[]): { groupId: string; memberIds: string[] }[] {
  const busy = skipped.filter(isRetryable);
  return [...new Set(busy.map((skip) => skip.groupId))].map((groupId) => ({ groupId, memberIds: busy.filter((skip) => skip.groupId === groupId).map((skip) => skip.memberId) }));
}

/** The first answer with its busy pairs replaced by what the second try said about them. */
export function mergeRetry<T extends BulkRun>(first: T, retries: readonly T[]): T {
  const skipped = [...first.skipped.filter((skip) => !isRetryable(skip)), ...retries.flatMap((retry) => retry.skipped)];
  const sum = (pick: (run: T) => number): number => retries.reduce((total, retry) => total + pick(retry), pick(first));
  if (isAssignRun(first)) return { ...first, skipped, assigned: sum((run) => (isAssignRun(run) ? run.assigned : 0)), already: sum((run) => (isAssignRun(run) ? run.already : 0)) };
  const count = (pick: (run: BulkUnassignResult) => number): number => sum((run) => (isAssignRun(run) ? 0 : pick(run)));
  return { ...first, skipped, removed: count((run) => run.removed), notAssigned: count((run) => run.notAssigned), shiftsCancelled: count((run) => run.shiftsCancelled) };
}
