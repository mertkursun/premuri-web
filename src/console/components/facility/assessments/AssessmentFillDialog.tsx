import { useState } from "react";
import { useTranslation } from "react-i18next";
import { assessmentKeys, useAssessmentForm, useAssessmentForms } from "../../../hooks/facility/assessmentQueries";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { isAnswered, totalOf } from "../../../lib/facility/assessments";
import { saveAssessment } from "../../../services/facility/assessments";
import { ASSESS_LIMITS, type AssessmentAnswers, type AssessmentSaved, type FormDetail } from "../../../types/facilityG2bAssess";
import "../../../styles/g2bAssess.css";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { Notice } from "../../ui/Notice";
import { SelectField } from "../../ui/SelectField";
import { LoadError, LoadingState, OrgErrorNotice } from "../../ui/states";
import { ScoreLines } from "./AssessmentView";
import { ScoreDisclaimer } from "./RightsNotice";

interface FillProps { orgPatientId: string; residentName: string; onClose: () => void }

/** A published form answered for a resident. After the save the screen shows the server's total and label, not its own sum. */
export function AssessmentFillDialog({ orgPatientId, residentName, onClose }: FillProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const forms = useAssessmentForms(orgId, false);
  const [formId, setFormId] = useState("");
  const [saved, setSaved] = useState<AssessmentSaved | null>(null);
  const form = useAssessmentForm(orgId, formId === "" ? null : formId);
  const published = (forms.data?.items ?? []).filter((item) => item.status === "published");
  const close = <Button variant="ghost" onClick={onClose}>{t("common.close")}</Button>;
  const body = () => {
    if (saved) {
      return (
        <>
          <Notice tone="success">{t("facility.g2bAssess.fill.saved")}</Notice>
          <ScoreLines total={saved.totalScore} max={saved.maxScore} band={saved.bandLabel} />
          <ScoreDisclaimer />
          <div className="pc-dialog__actions">{close}</div>
        </>
      );
    }
    if (!forms.data) return <>{forms.error ? <LoadError error={forms.error} onRetry={() => void forms.refetch()} /> : <LoadingState />}<div className="pc-dialog__actions">{close}</div></>;
    if (published.length === 0) return <><Notice tone="info">{t("facility.g2bAssess.fill.noForms")}</Notice><div className="pc-dialog__actions">{close}</div></>;
    return (
      <>
        <SelectField
          id="assess-fill-form"
          label={t("facility.g2bAssess.fill.form")}
          value={formId}
          options={[{ value: "", label: t("facility.g2bAssess.fill.chooseForm") }, ...published.map((item) => ({ value: item.id, label: t("facility.g2bAssess.formName", { title: item.title, version: item.version }) }))]}
          onChange={setFormId}
        />
        {formId === "" ? <div className="pc-dialog__actions">{close}</div> : form.data ? <Answers key={form.data.id} orgPatientId={orgPatientId} form={form.data} onSaved={setSaved} onClose={onClose} /> : form.error ? <LoadError error={form.error} onRetry={() => void form.refetch()} /> : <LoadingState />}
      </>
    );
  };
  return (
    <Dialog title={t("facility.g2bAssess.fill.title", { name: residentName })} onClose={onClose} isWide>
      <div className="pc-form">{body()}</div>
    </Dialog>
  );
}

function Answers({ orgPatientId, form, onSaved, onClose }: { orgPatientId: string; form: FormDetail; onSaved: (saved: AssessmentSaved) => void; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [answers, setAnswers] = useState<AssessmentAnswers>({});
  const [note, setNote] = useState("");
  const { run, isPending, error } = useOrgAction();
  const isComplete = isAnswered(form.questions, answers);
  const submit = async () => {
    if (isPending || !isComplete) return;
    const result = await run(() => saveAssessment(orgPatientId, form.id, answers, note.trim() === "" ? null : note.trim()), [assessmentKeys.resident(orgId, orgPatientId)]);
    if (result.ok) onSaved(result.data);
  };
  return (
    <form
      className="pc-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {form.description ? <p className="pc-caption">{form.description}</p> : null}
      {form.questions.map((question) => (
        <fieldset key={question.id} className="pc-assess-group pc-assess-question">
          <legend>{question.text}</legend>
          <div className="pc-assess-choices">
            {question.options.map((option, index) => (
              <label key={`${question.id}-${index}`} className="pc-assess-choice">
                <input type="radio" name={`assess-${question.id}`} checked={answers[question.id] === index} disabled={isPending} onChange={() => setAnswers((before) => ({ ...before, [question.id]: index }))} />
                <span>{t("facility.g2bAssess.view.answer", { label: option.label, score: option.score })}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="pc-field">
        <label className="pc-field__label" htmlFor="assess-fill-note">{t("facility.g2bAssess.fill.note")}</label>
        <textarea id="assess-fill-note" className="pc-textarea" rows={2} maxLength={ASSESS_LIMITS.note} value={note} onChange={(event) => setNote(event.target.value)} />
      </div>
      <div className="pc-assess-sums" role="status">
        <p><strong>{t("facility.g2bAssess.fill.total", { total: totalOf(form.questions, answers), max: form.maxScore })}</strong></p>
      </div>
      {error ? <OrgErrorNotice error={error} /> : null}
      <div className="pc-dialog__actions">
        <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
        <Button type="submit" disabled={!isComplete} isLoading={isPending}>{t("facility.g2.save")}</Button>
      </div>
    </form>
  );
}
