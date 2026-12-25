import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { countsOf, type BulkRun } from "../lib/bulkAssignModel";
import { runOffsetParts, sumRuns } from "../lib/bulkChunks";
import { applyTeamPart, previewTeam } from "../services/bulkAssign";
import type { OrgError } from "../services/errors";
import type { BulkAssignResult } from "../types/org";
import type { BulkProgress } from "./useBulkFlow";
import { keys } from "./queryKeys";

/**
 * "Apply the team": the server's preview of the whole team, then the real run in the parts the server cuts
 * (`org_apply_team_part`, at most 50 pairs each). A run that stops keeps what was written and goes on from the part
 * that failed, never from the start: `resumeAt` is that offset.
 */
export function useTeamApply(orgId: string, teamId: string) {
  const client = useQueryClient();
  const [preview, setPreview] = useState<BulkAssignResult | null>(null);
  const [previewError, setPreviewError] = useState<OrgError | null>(null);
  const [result, setResult] = useState<BulkRun | null>(null);
  const [runError, setRunError] = useState<OrgError | null>(null);
  const [isLost, setIsLost] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [progress, setProgress] = useState<BulkProgress | null>(null);
  const [resumeAt, setResumeAt] = useState<number | null>(null);

  const refresh = useCallback(
    () => [keys.teams(orgId), keys.staffLinks(orgId), keys.assignCandidates(orgId), keys.groupDetails(orgId)].forEach((queryKey) => void client.invalidateQueries({ queryKey })),
    [client, orgId],
  );

  const load = useCallback(async () => {
    setPreview(null);
    setPreviewError(null);
    setIsLost(false);
    const answer = await previewTeam(teamId);
    if (answer.ok) setPreview(answer.data);
    else setPreviewError(answer.error);
  }, [teamId]);

  const sendFrom = useCallback(
    async (offset: number, before: BulkRun | null, total: number) => {
      setIsPending(true);
      setRunError(null);
      setProgress({ done: offset, total });
      const outcome = await runOffsetParts(offset, (at) => applyTeamPart(teamId, at), (next) => setProgress({ done: next ?? total, total }));
      setIsPending(false);
      refresh();
      const summed = sumRuns([...(before ? [before] : []), ...outcome.runs]);
      if (!summed) {
        /* Nothing was answered at all: a coded refusal wrote nothing, a lost answer leads to a fresh preview. */
        if (outcome.error?.code === "UNKNOWN") setIsLost(true);
        else setRunError(outcome.error);
        return;
      }
      setResult(summed);
      setResumeAt(outcome.resumeAt);
      setRunError(outcome.error);
    },
    [refresh, teamId],
  );

  const confirm = useCallback(async () => {
    if (isPending || !preview) return;
    await sendFrom(0, null, countsOf(preview).total);
  }, [isPending, preview, sendFrom]);

  /** Goes on from the part that was not answered; the pairs already written stay in the sum as they were counted. */
  const resume = useCallback(async () => {
    if (isPending || !result || !progress || resumeAt === null) return;
    await sendFrom(resumeAt, result, progress.total);
  }, [isPending, progress, result, resumeAt, sendFrom]);

  const restPairs = resumeAt !== null && progress ? Math.max(progress.total - resumeAt, 0) : 0;
  return { preview, previewError, result, runError, isLost, isPending, progress, restPairs, load, confirm, resume };
}
