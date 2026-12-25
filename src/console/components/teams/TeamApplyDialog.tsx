import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useTeamApply } from "../../hooks/useTeamApply";
import { PATHS, withQuery } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import type { OrgTeam } from "../../types/org";
import { BulkPreview } from "../staff/bulk/BulkPreview";
import { BulkResult } from "../staff/bulk/BulkResult";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { OrgErrorNotice } from "../ui/states";

/** "Apply the team": the server's preview first, then the real run part by part, then every pair that was left with its reason. */
export function TeamApplyDialog({ team, onClose }: { team: OrgTeam; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const flow = useTeamApply(orgId, team.id);
  const { preview, previewError, result, runError, isLost, isPending, progress, restPairs, load, confirm, resume } = flow;
  const summary = useRef<HTMLParagraphElement>(null);

  /* The preview is read once, when the dialog opens. */
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    void load();
  });
  const hasResult = result !== null;
  useEffect(() => {
    if (hasResult) summary.current?.focus();
  }, [hasResult]);

  const progressLine = (
    <p className="pc-num pc-bulk__progress" role="status">
      {isPending && progress ? t("bulk.progress", { done: format.number(progress.done), total: format.number(progress.total) }) : null}
    </p>
  );

  const body = () => {
    if (result) {
      return (
        <>
          {restPairs > 0 && progress ? (
            <Notice tone="error" action={<Button variant="outline" size="sm" isLoading={isPending} loadingLabel={t("bulk.stopped.pending")} onClick={() => void resume()}>{t("teams.continue", { count: restPairs })}</Button>}>
              {t("bulk.stopped.assign", { done: format.number(progress.total - restPairs), total: format.number(progress.total), rest: format.number(restPairs) })}
            </Notice>
          ) : null}
          <BulkResult mode="assign" result={result} summaryRef={summary} isRetrying={isPending}>
            <Button disabled={isPending} onClick={onClose}>{t("common.close")}</Button>
          </BulkResult>
          {runError ? <OrgErrorNotice error={runError} /> : null}
          {progressLine}
        </>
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
        {progressLine}
      </>
    );
  };

  return (
    <Dialog title={t("teams.applyTitle", { name: team.name })} onClose={onClose} isLocked={isPending} isWide>
      {body()}
    </Dialog>
  );
}
