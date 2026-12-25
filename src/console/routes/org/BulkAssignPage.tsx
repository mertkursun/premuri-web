import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { BulkPreview } from "../../components/staff/bulk/BulkPreview";
import { BulkResult } from "../../components/staff/bulk/BulkResult";
import { BulkSelect } from "../../components/staff/bulk/BulkSelect";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { Segment } from "../../components/ui/Segment";
import { Stepper } from "../../components/ui/Stepper";
import { OrgErrorNotice } from "../../components/ui/states";
import { useBulkFlow, type BulkStep } from "../../hooks/useBulkFlow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useUnsavedGuard } from "../../hooks/useUnsavedGuard";
import { useConsoleLocation } from "../location";
import { PATHS } from "../paths";
import { ConsoleLink } from "../Redirect";

const STEPS: readonly BulkStep[] = ["select", "preview", "result"];
const NONE: ReadonlySet<string> = new Set();

/** `/console/staff/assign` (gap plan G09, owner and manager): many staff to many patients in one request, pair by pair. */
export function BulkAssignPage() {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const { query } = useConsoleLocation();
  const flow = useBulkFlow(orgId);
  const { step, mode, isPending } = flow;
  const heading = useRef<HTMLHeadingElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const lastStep = useRef(step);
  const guard = useUnsavedGuard();
  useEffect(() => guard("bulk", isPending), [guard, isPending]);
  /* A new step takes the focus: its heading, and on the result the sentence that sums it up. The arrival on the page does not. */
  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    (step === "result" ? summary : heading).current?.focus();
  }, [step]);

  /* Always in the page while a step that can run is open, so that its changes are announced. */
  const progressLine = (
    <p className="pc-num pc-bulk__progress" role="status">
      {isPending && flow.progress ? t("bulk.progress", { done: format.number(flow.progress.done), total: format.number(flow.progress.total) }) : null}
    </p>
  );
  return (
    <div className="pc-stack pc-bulk">
      <div className="pc-pagebar">
        <Stepper label={t("bulk.steps.label")} current={step} doneLabel={t("bulk.steps.done")} steps={STEPS.map((id) => ({ id, label: t(`bulk.steps.${id}`) }))} />
        {step === "select" ? (
          <Segment
            label={t("bulk.mode.label")}
            value={mode}
            options={[{ value: "assign", label: t("bulk.mode.assign") }, { value: "unassign", label: t("bulk.mode.unassign") }]}
            onChange={(next) => {
              flow.setMode(next);
              /* A patient without consent can lose staff but cannot get any: the choice of patients starts again. */
              flow.setGroups(NONE);
            }}
          />
        ) : null}
      </div>
      <h2 className={step === "select" ? "pc-sr" : "pc-title"} tabIndex={-1} ref={heading}>{t(`bulk.title.${step}.${mode}`)}</h2>
      {step === "select" ? (
        <BulkSelect mode={mode} members={flow.members} groups={flow.groups} initialTeamId={query.get("team")} onMembers={flow.setMembers} onGroups={flow.setGroups} onPreview={() => void flow.openPreview()} />
      ) : null}
      {step === "preview" ? (
        <section className="pc-card pc-block" aria-label={t(`bulk.title.preview.${mode}`)}>
          {flow.isLost ? (
            <Notice tone="error" action={<Button variant="outline" size="sm" onClick={() => void flow.openPreview()}>{t("bulk.lost.again")}</Button>}>
              {t(`bulk.lost.${mode}`)}
            </Notice>
          ) : (
            <>
              <BulkPreview mode={mode} preview={flow.preview} error={flow.previewError} onRetry={() => void flow.openPreview()} onConfirm={() => void flow.confirm()} isPending={isPending} onBack={flow.backToSelect} backLabel={t("bulk.preview.back")} />
              {flow.previewError ? <div className="pc-actions"><Button variant="ghost" onClick={flow.backToSelect}>{t("bulk.preview.back")}</Button></div> : null}
            </>
          )}
          {flow.runError ? <OrgErrorNotice error={flow.runError} /> : null}
          {progressLine}
        </section>
      ) : null}
      {step === "result" && flow.result ? (
        <section className="pc-card pc-block" aria-label={t(`bulk.title.result.${mode}`)}>
          {flow.restPairs > 0 && flow.progress ? (
            <Notice tone="error" action={<Button variant="outline" size="sm" isLoading={isPending} loadingLabel={t("bulk.stopped.pending")} onClick={() => void flow.retryRest()}>{t("bulk.stopped.retry", { count: flow.restPairs })}</Button>}>
              {t(`bulk.stopped.${mode}`, { done: format.number(flow.progress.total - flow.restPairs), total: format.number(flow.progress.total), rest: format.number(flow.restPairs) })}
            </Notice>
          ) : null}
          <BulkResult mode={mode} result={flow.result} summaryRef={summary} onRetryBusy={flow.restPairs > 0 ? undefined : () => void flow.retryBusy()} isRetrying={isPending}>
            <Button variant="ghost" disabled={isPending} onClick={flow.restart}>{t("bulk.result.again")}</Button>
            <ConsoleLink className="pc-btn pc-btn--primary pc-btn--md" to={PATHS.staff}>{t("bulk.result.back")}</ConsoleLink>
          </BulkResult>
          {flow.runError ? <OrgErrorNotice error={flow.runError} /> : null}
          {progressLine}
        </section>
      ) : null}
    </div>
  );
}
