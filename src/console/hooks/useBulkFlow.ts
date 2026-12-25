import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import { busyRequests, mergeRetry, type BulkMode, type BulkRun } from "../lib/bulkAssignModel";
import { chunkRequests, pairsIn, runChunks, sumRuns, type BulkChunk } from "../lib/bulkChunks";
import { bulkAssign, bulkUnassign } from "../services/bulkAssign";
import type { OrgError } from "../services/errors";
import type { OrgResult } from "../services/orgSession";
import { keys } from "./queryKeys";

export type BulkStep = "select" | "preview" | "result";
const NONE: ReadonlySet<string> = new Set();
const NO_CHUNKS: readonly BulkChunk[] = [];
/** Pairs answered so far of the pairs of the real run. */
export interface BulkProgress { done: number; total: number }

/**
 * Select → the server's dry run → the real run → the result. The preview always comes from the server, in one request
 * for the whole selection; the real run goes in parts of at most `BULK_CHUNK_PAIRS` pairs. When the very first answer
 * of the real run never arrives the user is sent back to a fresh preview, which shows what really happened.
 */
export function useBulkFlow(orgId: string) {
  const client = useQueryClient();
  const [mode, setMode] = useState<BulkMode>("assign");
  const [members, setMembers] = useState<ReadonlySet<string>>(NONE);
  const [groups, setGroups] = useState<ReadonlySet<string>>(NONE);
  const [step, setStep] = useState<BulkStep>("select");
  const [preview, setPreview] = useState<BulkRun | null>(null);
  const [previewError, setPreviewError] = useState<OrgError | null>(null);
  const [result, setResult] = useState<BulkRun | null>(null);
  const [runError, setRunError] = useState<OrgError | null>(null);
  const [isLost, setIsLost] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [progress, setProgress] = useState<BulkProgress | null>(null);
  /** The parts of a stopped run that were not answered. */
  const [rest, setRest] = useState<readonly BulkChunk[]>(NO_CHUNKS);
  /** Only the latest preview request may fill the screen. */
  const asked = useRef(0);

  const send = useCallback(
    (memberIds: readonly string[], groupIds: readonly string[], isDryRun: boolean): Promise<OrgResult<BulkRun>> =>
      mode === "assign" ? bulkAssign(orgId, memberIds, groupIds, isDryRun) : bulkUnassign(orgId, memberIds, groupIds, isDryRun),
    [mode, orgId],
  );
  const refresh = useCallback(
    () => [keys.staffLinks(orgId), keys.assignCandidates(orgId), keys.allShifts(orgId), keys.teams(orgId), keys.groupDetails(orgId)].forEach((queryKey) => void client.invalidateQueries({ queryKey })),
    [client, orgId],
  );

  const openPreview = useCallback(async () => {
    asked.current += 1;
    const ticket = asked.current;
    setStep("preview");
    setPreview(null);
    setPreviewError(null);
    setRunError(null);
    setIsLost(false);
    const answer = await send([...members], [...groups], true);
    if (ticket !== asked.current) return;
    if (answer.ok) setPreview(answer.data);
    else setPreviewError(answer.error);
  }, [groups, members, send]);

  /** A coded refusal means that nothing was written; an answer that never came may hide a finished run. */
  const fail = useCallback(
    (error: OrgError) => {
      if (error.code !== "UNKNOWN") return setRunError(error);
      setIsLost(true);
      refresh();
    },
    [refresh],
  );

  /** Sends the parts in order. What arrived is shown even when a later part fails; the unanswered parts wait for "retry the rest". */
  const sendParts = useCallback(
    async (chunks: readonly BulkChunk[], before: BulkRun | null, pairsBefore: number, pairsTotal: number) => {
      setIsPending(true);
      setRunError(null);
      setRest(NO_CHUNKS);
      setProgress({ done: pairsBefore, total: pairsTotal });
      const outcome = await runChunks(chunks, (chunk) => send(chunk.memberIds, chunk.groupIds, false), (pairs) => setProgress({ done: pairsBefore + pairs, total: pairsTotal }));
      setIsPending(false);
      const summed = sumRuns([...(before ? [before] : []), ...outcome.runs]);
      /* Nothing was answered at all: a coded refusal wrote nothing, a lost answer leads to a fresh preview. */
      if (!summed) return outcome.error ? fail(outcome.error) : undefined;
      refresh();
      setResult(summed);
      setRest(outcome.rest);
      setRunError(outcome.error);
      setStep("result");
    },
    [fail, refresh, send],
  );

  const confirm = useCallback(async () => {
    if (isPending) return;
    const chunks = chunkRequests([...members], [...groups]);
    await sendParts(chunks, null, 0, pairsIn(chunks));
  }, [groups, isPending, members, sendParts]);

  /** Only the parts that were never answered; the pairs already written stay in the sum as they were counted. */
  const retryRest = useCallback(async () => {
    if (isPending || !result || !progress || rest.length === 0) return;
    await sendParts(rest, result, progress.total - pairsIn(rest), progress.total);
  }, [isPending, progress, rest, result, sendParts]);

  const retryBusy = useCallback(async () => {
    if (isPending || !result) return;
    setIsPending(true);
    setRunError(null);
    const chunks = busyRequests(result.skipped).flatMap((request) => chunkRequests(request.memberIds, [request.groupId]));
    const outcome = await runChunks(chunks, (chunk) => send(chunk.memberIds, chunk.groupIds, false));
    setIsPending(false);
    refresh();
    if (outcome.error) return setRunError(outcome.error);
    setResult(mergeRetry(result, outcome.runs));
  }, [isPending, refresh, result, send]);

  const backToSelect = useCallback(() => {
    asked.current += 1;
    setStep("select");
    setRunError(null);
    setIsLost(false);
  }, []);
  const restart = useCallback(() => {
    backToSelect();
    setMembers(NONE);
    setGroups(NONE);
    setPreview(null);
    setResult(null);
    setRest(NO_CHUNKS);
    setProgress(null);
  }, [backToSelect]);

  return { mode, setMode, members, setMembers, groups, setGroups, step, preview, previewError, result, runError, isLost, isPending, progress, restPairs: pairsIn(rest), openPreview, confirm, retryBusy, retryRest, backToSelect, restart };
}
