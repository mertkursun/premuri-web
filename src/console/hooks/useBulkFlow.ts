import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import { busyRequests, mergeRetry, type BulkMode, type BulkRun } from "../lib/bulkAssignModel";
import { bulkAssign, bulkUnassign } from "../services/bulkAssign";
import type { OrgError } from "../services/errors";
import type { OrgResult } from "../services/orgSession";
import { keys } from "./queryKeys";

export type BulkStep = "select" | "preview" | "result";
const NONE: ReadonlySet<string> = new Set();

/**
 * Select → the server's dry run → the real run → the result. The preview always comes from the server; when the answer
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

  const confirm = useCallback(async () => {
    if (isPending) return;
    setIsPending(true);
    setRunError(null);
    const answer = await send([...members], [...groups], false);
    setIsPending(false);
    if (!answer.ok) return fail(answer.error);
    refresh();
    setResult(answer.data);
    setStep("result");
  }, [fail, groups, isPending, members, refresh, send]);

  const retryBusy = useCallback(async () => {
    if (isPending || !result) return;
    setIsPending(true);
    setRunError(null);
    let retries: BulkRun[] = [];
    for (const request of busyRequests(result.skipped)) {
      const answer = await send(request.memberIds, [request.groupId], false);
      if (!answer.ok) {
        setIsPending(false);
        refresh();
        return setRunError(answer.error);
      }
      retries = [...retries, answer.data];
    }
    setIsPending(false);
    refresh();
    setResult(mergeRetry(result, retries));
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
  }, [backToSelect]);

  return { mode, setMode, members, setMembers, groups, setGroups, step, preview, previewError, result, runError, isLost, isPending, openPreview, confirm, retryBusy, backToSelect, restart };
}
