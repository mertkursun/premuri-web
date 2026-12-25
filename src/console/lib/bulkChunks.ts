import type { BulkAssignResult, BulkUnassignResult } from "../types/org";
import { isAssignRun, type BulkRun } from "./bulkAssignModel";

/**
 * The real run of a bulk assignment goes to the server in parts: one request holds the rows of its groups locked for as
 * long as it runs, and an SOS on one of them waits that long. A part never carries more than this many pairs.
 */
export const BULK_CHUNK_PAIRS = 50;

/** One request: every person of the part with every group of the part. */
export interface BulkChunk { memberIds: readonly string[]; groupIds: readonly string[] }
export const pairsOf = (chunk: BulkChunk): number => chunk.memberIds.length * chunk.groupIds.length;
export const pairsIn = (chunks: readonly BulkChunk[]): number => chunks.reduce((total, chunk) => total + pairsOf(chunk), 0);

function slices(ids: readonly string[], size: number): string[][] {
  const count = Math.ceil(ids.length / size);
  return Array.from({ length: count }, (_, index) => ids.slice(index * size, (index + 1) * size));
}

/**
 * The selection as parts of at most `size` pairs, in one fixed order whatever the order of the clicks: people sorted,
 * then groups sorted. Every pair is in exactly one part. A group is in one request unless more people were chosen than
 * a part can hold.
 */
export function chunkRequests(memberIds: readonly string[], groupIds: readonly string[], size: number = BULK_CHUNK_PAIRS): BulkChunk[] {
  const members = [...new Set(memberIds)].sort();
  const groups = [...new Set(groupIds)].sort();
  if (members.length === 0 || groups.length === 0 || size < 1) return [];
  return slices(members, size).flatMap((part) => slices(groups, Math.max(1, Math.floor(size / part.length))).map((groupPart) => ({ memberIds: part, groupIds: groupPart })));
}

const total = <T>(runs: readonly T[], pick: (run: T) => number): number => runs.reduce((sum, run) => sum + pick(run), 0);
const isUnassignRun = (run: BulkRun): run is BulkUnassignResult => !isAssignRun(run);

/** The answers of the parts as one answer: every number is the sum, every skipped pair is kept in the order it came. */
export function sumRuns(runs: readonly BulkRun[]): BulkRun | null {
  const [first] = runs;
  if (!first) return null;
  const skipped = runs.flatMap((run) => run.skipped);
  if (isAssignRun(first)) {
    const parts: BulkAssignResult[] = runs.filter(isAssignRun);
    return { isDryRun: false, toAssign: [], skipped, assigned: total(parts, (run) => run.assigned), already: total(parts, (run) => run.already) };
  }
  const parts = runs.filter(isUnassignRun);
  return { isDryRun: false, skipped, removed: total(parts, (run) => run.removed), notAssigned: total(parts, (run) => run.notAssigned), shiftsCancelled: total(parts, (run) => run.shiftsCancelled) };
}

export interface ChunkOutcome<E> {
  /** The answers that arrived, in the order of the parts. */
  runs: BulkRun[];
  /** The parts that were not answered: the one that failed first, then the ones never sent. Empty when all went through. */
  rest: BulkChunk[];
  error: E | null;
}

type Answer<E> = { ok: true; data: BulkRun } | { ok: false; error: E };

/** Sends the parts one after the other and stops at the first one that fails; a part that was answered is never sent again. */
export async function runChunks<E>(chunks: readonly BulkChunk[], send: (chunk: BulkChunk) => Promise<Answer<E>>, onProgress?: (pairsDone: number) => void): Promise<ChunkOutcome<E>> {
  let runs: BulkRun[] = [];
  let pairsDone = 0;
  for (const [index, chunk] of chunks.entries()) {
    const answer = await send(chunk);
    if (!answer.ok) return { runs, rest: chunks.slice(index), error: answer.error };
    runs = [...runs, answer.data];
    pairsDone += pairsOf(chunk);
    onProgress?.(pairsDone);
  }
  return { runs, rest: [], error: null };
}

/** One answered part of a run that the server cuts itself: where the next part starts, null after the last one. */
export interface OffsetPart { run: BulkRun; nextOffset: number | null }
export interface OffsetOutcome<E> {
  runs: BulkRun[];
  /** Where an unfinished run goes on: the offset of the part that failed. Null when every part was answered. */
  resumeAt: number | null;
  error: E | null;
}

/** Asks for part after part from `start`, each from the offset the part before gave; stops at the first one that fails. */
export async function runOffsetParts<E>(start: number, send: (offset: number) => Promise<{ ok: true; data: OffsetPart } | { ok: false; error: E }>, onProgress?: (nextOffset: number | null) => void): Promise<OffsetOutcome<E>> {
  let runs: BulkRun[] = [];
  let offset: number | null = start;
  while (offset !== null) {
    const answer = await send(offset);
    if (!answer.ok) return { runs, resumeAt: offset, error: answer.error };
    runs = [...runs, answer.data.run];
    offset = answer.data.nextOffset;
    onProgress?.(offset);
  }
  return { runs, resumeAt: null, error: null };
}
