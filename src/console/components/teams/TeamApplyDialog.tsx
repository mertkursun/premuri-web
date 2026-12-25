import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { keys } from "../../hooks/queryKeys";
import { useOrgScope } from "../../hooks/useOrgScope";
import { PATHS, withQuery } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import { applyTeam } from "../../services/bulkAssign";
import type { OrgError } from "../../services/errors";
import type { BulkAssignResult, OrgTeam } from "../../types/org";
import { BulkPreview } from "../staff/bulk/BulkPreview";
import { BulkResult } from "../staff/bulk/BulkResult";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { OrgErrorNotice } from "../ui/states";

/** "Apply the team": the server's preview first, then the real run, then every pair that was left with its reason. */
export function TeamApplyDialog({ team, onClose }: { team: OrgTeam; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const client = useQueryClient();
  const [preview, setPreview] = useState<BulkAssignResult | null>(null);
  const [previewError, setPreviewError] = useState<OrgError | null>(null);
  const [result, setResult] = useState<BulkAssignResult | null>(null);
  const [runError, setRunError] = useState<OrgError | null>(null);
  const [isLost, setIsLost] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const summary = useRef<HTMLParagraphElement>(null);
  const refresh = () => [keys.teams(orgId), keys.staffLinks(orgId), keys.assignCandidates(orgId), keys.groupDetails(orgId)].forEach((queryKey) => void client.invalidateQueries({ queryKey }));

  const load = async () => {
    setPreview(null);
    setPreviewError(null);
    setIsLost(false);
    const answer = await applyTeam(team.id, true);
    if (answer.ok) setPreview(answer.data);
    else setPreviewError(answer.error);
  };
  /* The preview is read once, when the dialog opens. */
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    void load();
  });
  useEffect(() => {
    if (result) summary.current?.focus();
  }, [result]);

  const confirm = async () => {
    if (isPending) return;
    setIsPending(true);
    setRunError(null);
    const answer = await applyTeam(team.id, false);
    setIsPending(false);
    refresh();
    if (answer.ok) setResult(answer.data);
    else if (answer.error.code === "UNKNOWN") setIsLost(true);
    else setRunError(answer.error);
  };

  const body = () => {
    if (result) {
      return (
        <BulkResult mode="assign" result={result} summaryRef={summary}>
          <Button onClick={onClose}>{t("common.close")}</Button>
        </BulkResult>
      );
    }
    if (isLost) {
      return (
        <Notice tone="error" action={<Button variant="outline" size="sm" onClick={() => void load()}>{t("bulk.lost.again")}</Button>}>
          {t("bulk.lost.assign")}
        </Notice>
      );
    }
    if (previewError?.code === "TEAM_TOO_LARGE") {
      return (
        <>
          <Notice tone="info" action={<ConsoleLink className="pc-link pc-link--strong" to={withQuery(PATHS.staffAssign, { team: team.id })}>{t("teams.openInBulk")}</ConsoleLink>}>
            {t("teams.tooLarge")}
          </Notice>
          <div className="pc-dialog__actions"><Button variant="ghost" onClick={onClose}>{t("common.close")}</Button></div>
        </>
      );
    }
    return (
      <>
        <BulkPreview mode="assign" preview={preview} error={previewError} onRetry={() => void load()} onConfirm={() => void confirm()} isPending={isPending} onBack={onClose} backLabel={t("common.cancel")} />
        {previewError ? <div className="pc-dialog__actions"><Button variant="ghost" onClick={onClose}>{t("common.close")}</Button></div> : null}
        {runError ? <OrgErrorNotice error={runError} /> : null}
      </>
    );
  };

  return (
    <Dialog title={t("teams.applyTitle", { name: team.name })} onClose={onClose} isLocked={isPending} isWide>
      {body()}
    </Dialog>
  );
}
