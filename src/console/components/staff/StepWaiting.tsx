import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useStepStatus } from "../../hooks/useStepStatus";
import { memberCode } from "../../lib/staffModel";
import type { StepStatus } from "../../types/step";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { ConfirmStepDialog } from "./ConfirmStepDialog";

/** On the overview and the staff list: carers who cannot open their patients until someone confirms them. Nothing to say = nothing shown. */
export function StepWaiting() {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const now = useNow();
  const steps = useStepStatus(orgId);
  const [target, setTarget] = useState<StepStatus | null>(null);
  const rows = steps.data ?? [];
  const waiting = rows.filter((row) => row.state === "confirm_wait");
  const renewing = rows.filter((row) => row.state === "reset_pending");
  const nameOf = (row: StepStatus) => row.name ?? t("staff.unnamed", { code: memberCode(row.memberId) });
  const isUnread = steps.data === undefined && steps.error !== null;
  return (
    <>
      <p className="pc-sr" role="status">{waiting.length > 0 ? t("step.waitingTitle", { count: waiting.length }) : ""}</p>
      {isUnread ? <Notice tone="info" action={<Button variant="outline" size="sm" onClick={() => void steps.refetch()}>{t("common.retry")}</Button>}>{t("step.unread")}</Notice> : null}
      {waiting.length + renewing.length > 0 ? (
        <section className={waiting.length > 0 ? "pc-card pc-block pc-waiting" : "pc-card pc-block"} aria-labelledby="step-waiting-title">
          <h2 className="pc-subtitle pc-num" id="step-waiting-title">{waiting.length > 0 ? t("step.waitingTitle", { count: waiting.length }) : t("step.renewingTitle")}</h2>
          {waiting.length > 0 ? <p>{t("step.waitingBody")}</p> : null}
          {waiting.length > 0 ? (
            <ul className="pc-lines">
              {waiting.map((row) => (
                <li key={row.memberId}>
                  <strong>{nameOf(row)}</strong>
                  <span>{t(`roles.${row.role}`)}</span>
                  <span className="pc-num pc-lines__grow">{row.resetAt ? t("step.resetOn", { time: format.dayTime(row.resetAt, now) }) : null}</span>
                  {row.canConfirm ? <Button size="sm" aria-label={t("step.confirmLabel", { name: nameOf(row) })} onClick={() => setTarget(row)}>{t("step.confirm")}</Button> : <span className="pc-caption">{t("step.notYours")}</span>}
                </li>
              ))}
            </ul>
          ) : null}
          {renewing.length > 0 ? <p className="pc-caption">{t("step.renewingBody", { names: renewing.map(nameOf).join(", ") })}</p> : null}
        </section>
      ) : null}
      {target ? <ConfirmStepDialog status={target} name={nameOf(target)} onClose={() => setTarget(null)} /> : null}
    </>
  );
}
