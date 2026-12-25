import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useStepStatus } from "../../hooks/useStepStatus";
import { isStepInUse, stepLabel } from "../../lib/stepModel";
import type { StaffMember } from "../../types/org";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { ConfirmStepDialog } from "./ConfirmStepDialog";
import { StepTag } from "./StepTag";

/** The member's security code in the app. The console can see and confirm it, never remove or replace it. */
export function StepCard({ member, name }: { member: StaffMember; name: string }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const now = useNow();
  const { data, error, refetch } = useStepStatus(orgId);
  const [isOpen, setIsOpen] = useState(false);
  const status = isStepInUse(data) ? data.find((row) => row.memberId === member.memberId) : undefined;
  const label = status ? stepLabel(status) : null;
  /* An unread status is not "no code": the card says so instead of leaving the page as if nothing were to see. */
  if (data === undefined && error) {
    return (
      <section className="pc-card pc-block pc-col-12" aria-labelledby="step-title">
        <h2 className="pc-subtitle" id="step-title">{t("step.title")}</h2>
        <Notice tone="info" action={<Button variant="outline" size="sm" onClick={() => void refetch()}>{t("common.retry")}</Button>}>{t("step.unreadOne")}</Notice>
      </section>
    );
  }
  if (!status || !label) return null;
  const facts = [
    ["resetAt", status.resetAt ? format.dayTime(status.resetAt, now) : null],
    ["enrolledAt", status.enrolledAt ? format.dayTime(status.enrolledAt, now) : null],
    ["confirmedAt", status.confirmedAt ? format.dayTime(status.confirmedAt, now) : null],
    ["confirmedBy", status.confirmedAt ? status.confirmedBy : null],
  ].filter((fact): fact is [string, string] => fact[1] !== null);
  return (
    <section className={label === "waiting" ? "pc-card pc-block pc-col-12 pc-waiting" : "pc-card pc-block pc-col-12"} aria-labelledby="step-title">
      <div className="pc-block__head">
        <h2 className="pc-subtitle" id="step-title">{t("step.title")}</h2>
        <StepTag status={status} />
      </div>
      <p>{t(`step.about.${label}`)}</p>
      {facts.length > 0 ? <dl className="pc-facts pc-num">{facts.map(([key, value]) => <div key={key}><dt>{t(`step.fact.${key}`)}</dt><dd>{value}</dd></div>)}</dl> : null}
      {label === "waiting" ? <div>{status.canConfirm ? <Button onClick={() => setIsOpen(true)}>{t("step.confirm")}</Button> : <p className="pc-caption">{t("step.notYours")}</p>}</div> : null}
      {isOpen ? <ConfirmStepDialog status={status} name={name} onClose={() => setIsOpen(false)} /> : null}
    </section>
  );
}
