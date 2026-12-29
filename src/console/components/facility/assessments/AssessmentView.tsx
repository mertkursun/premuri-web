import { useState } from "react";
import { useTranslation } from "react-i18next";
import { assessmentKeys, useAssessmentDetail } from "../../../hooks/facility/assessmentQueries";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { voidAssessment } from "../../../services/facility/assessments";
import type { AssessmentDetail } from "../../../types/facilityG2bAssess";
import "../../../styles/g2bAssess.css";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { Notice } from "../../ui/Notice";
import { LoadError, LoadingState, OrgErrorNotice } from "../../ui/states";
import { Tag } from "../../ui/Tag";
import { ScoreDisclaimer } from "./RightsNotice";
import { TranslateNote } from "../../ai/TranslateNote";

/** The server's total and label, as two short lines. */
export function ScoreLines({ total, max, band }: { total: number; max: number; band: string | null }) {
  const { t } = useTranslation("console");
  return (
    <div className="pc-assess-sums">
      <p><strong>{t("facility.g2bAssess.result.score", { total, max })}</strong></p>
      <p>{t("facility.g2bAssess.result.band", { label: band ?? t("facility.g2bAssess.noBand") })}</p>
    </div>
  );
}

/** One stored assessment: the form as it was then, what was chosen, the total. Voiding marks it, nothing is deleted. */
export function AssessmentView({ assessmentId, onClose }: { assessmentId: string; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const detail = useAssessmentDetail(orgId, assessmentId);
  const [isConfirming, setIsConfirming] = useState(false);
  const { run, isPending, error } = useOrgAction();
  const doVoid = async (item: AssessmentDetail) => {
    if (isPending) return;
    const result = await run(() => voidAssessment(item.id), [assessmentKeys.resident(orgId, item.orgPatientId), assessmentKeys.detail(orgId, item.id)]);
    if (result.ok) onClose();
  };
  const item = detail.data;
  return (
    <Dialog title={item ? t("facility.g2bAssess.view.title", { title: item.form.title, version: item.form.version }) : t("facility.g2bAssess.view.loading")} onClose={onClose} isLocked={isPending} isWide>
      <div className="pc-form">
        {item ? <Body item={item} /> : detail.error ? <LoadError error={detail.error} onRetry={() => void detail.refetch()} /> : <LoadingState />}
        {item && isConfirming ? <Notice tone="warning">{t("facility.g2bAssess.view.voidConfirm")}</Notice> : null}
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          {item && isConfirming ? (
            <>
              <Button variant="ghost" disabled={isPending} onClick={() => setIsConfirming(false)}>{t("common.cancel")}</Button>
              <Button variant="danger" isLoading={isPending} onClick={() => void doVoid(item)}>{t("facility.g2bAssess.view.voidYes")}</Button>
            </>
          ) : (
            <>
              {item?.canVoid && !item.isVoided ? <Button variant="danger-outline" onClick={() => setIsConfirming(true)}>{t("facility.g2bAssess.view.void")}</Button> : null}
              <Button variant="ghost" onClick={onClose}>{t("common.close")}</Button>
            </>
          )}
        </div>
      </div>
    </Dialog>
  );
}

function Body({ item }: { item: AssessmentDetail }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  return (
    <>
      <p className="pc-caption">
        {t("facility.g2bAssess.view.meta", { time: format.dateTime(item.assessedAt), name: item.assessorName ?? t("facility.meds.unknownPerson") })}{" "}
        {item.isVoided ? <Tag tone="danger">{t("facility.g2bAssess.resident.voided")}</Tag> : null}
      </p>
      <ul className="pc-assess-answers" aria-label={t("facility.g2bAssess.view.answers")}>
        {item.form.questions.map((question) => {
          const chosen = question.options[item.answers[question.id] ?? -1];
          return (
            <li key={question.id}>
              <p>{question.text}</p>
              <p>{chosen ? t("facility.g2bAssess.view.answer", { label: chosen.label, score: chosen.score }) : t("facility.g2bAssess.none")}</p>
            </li>
          );
        })}
      </ul>
      <ScoreLines total={item.totalScore} max={item.form.maxScore} band={item.bandLabel} />
      {item.note ? <p className="pc-g2-card__body">{t("facility.g2bAssess.view.note", { note: item.note })}</p> : null}
      {item.isVoided ? null : <TranslateNote source="assessment" id={item.id} text={item.note} />}
      <ScoreDisclaimer />
    </>
  );
}
