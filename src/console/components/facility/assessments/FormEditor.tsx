import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { assessmentKeys, useAssessmentForm } from "../../../hooks/facility/assessmentQueries";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { draftFromForm, emptyDraft, emptyQuestion, formProblems, maxScoreOf, sampleOf, toFormInput, type FormDraft, type FormProblem, type QuestionDraft, type Sample } from "../../../lib/facility/assessments";
import { saveAssessmentForm } from "../../../services/facility/assessments";
import { ASSESS_LIMITS, type FormDetail } from "../../../types/facilityG2bAssess";
import "../../../styles/g2bAssess.css";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { LoadError, LoadingState, OrgErrorNotice } from "../../ui/states";
import { TextField } from "../../ui/TextField";
import { BandEditor } from "./BandEditor";
import { QuestionEditor } from "./QuestionEditor";
import { RightsNotice } from "./RightsNotice";

interface FormEditorProps { /** null: a new form. A published form's id: the draft of its next version. */ formId: string | null; onClose: () => void }

/** The editor of a form. The rights notice is above everything, whatever else the dialog shows. */
export function FormEditor({ formId, onClose }: FormEditorProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const form = useAssessmentForm(orgId, formId);
  const title = formId === null ? "titleNew" : form.data?.status === "published" ? "titleVersion" : "titleEdit";
  return (
    <Dialog title={t(`facility.g2bAssess.editor.${title}`)} onClose={onClose} isWide>
      <div className="pc-form pc-assess-editor">
        <RightsNotice />
        {formId === null ? <EditorFields source={null} onClose={onClose} /> : form.data ? <EditorFields source={form.data} onClose={onClose} /> : form.error ? <LoadError error={form.error} onRetry={() => void form.refetch()} /> : <LoadingState />}
        {formId !== null && !form.data ? (
          <div className="pc-dialog__actions">
            <Button variant="ghost" onClick={onClose}>{t("common.close")}</Button>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}

function SampleLine({ name, sample }: { name: "sampleFirst" | "sampleHighest"; sample: Sample }) {
  const { t } = useTranslation("console");
  return <p>{t(`facility.g2bAssess.editor.${name}`, { total: sample.total, band: sample.band ?? t("facility.g2bAssess.noBand") })}</p>;
}

function EditorFields({ source, onClose }: { source: FormDetail | null; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [draft, setDraft] = useState<FormDraft>(() => (source ? draftFromForm(source) : emptyDraft()));
  const [problems, setProblems] = useState<readonly FormProblem[]>([]);
  const { run, isPending, error, reset } = useOrgAction();
  const change = (next: FormDraft) => {
    setDraft(next);
    /* After a failed save the marks follow the typing; before one, nothing is marked. */
    if (problems.length > 0) setProblems(formProblems(next));
    reset();
  };
  const errorOf = (path: string): string | null => {
    const found = problems.find((problem) => problem.path === path);
    return found ? t(`facility.g2bAssess.validation.${found.code}`) : null;
  };
  const setQuestion = (next: QuestionDraft) => change({ ...draft, questions: draft.questions.map((question) => (question.key === next.key ? next : question)) });
  const input = toFormInput(draft);
  const sample = sampleOf(input);
  const submit = async () => {
    if (isPending) return;
    const found = formProblems(draft);
    setProblems(found);
    if (found.length > 0) return;
    const result = await run(() => saveAssessmentForm(orgId, source?.id ?? null, toFormInput(draft)), [assessmentKeys.formsOf(orgId), ...(source ? [assessmentKeys.form(orgId, source.id)] : [])]);
    if (result.ok) onClose();
  };
  const countError = errorOf("questions");
  return (
    <form
      className="pc-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {source?.status === "published" ? <p className="pc-caption">{t("facility.g2bAssess.editor.versionHint")}</p> : null}
      <TextField id="assess-title" label={t("facility.g2bAssess.editor.title")} value={draft.title} maxLength={ASSESS_LIMITS.title} error={errorOf("title")} onChange={(event) => change({ ...draft, title: event.target.value })} />
      <div className="pc-field">
        <label className="pc-field__label" htmlFor="assess-description">{t("facility.g2bAssess.editor.description")}</label>
        <textarea id="assess-description" className="pc-textarea" rows={2} maxLength={ASSESS_LIMITS.description} value={draft.description} onChange={(event) => change({ ...draft, description: event.target.value })} />
      </div>
      <section className="pc-assess-group" aria-labelledby="assess-questions-title">
        <div className="pc-assess-head">
          <h3 id="assess-questions-title">{t("facility.g2bAssess.editor.questions")}</h3>
          <Button variant="outline" size="sm" disabled={draft.questions.length >= ASSESS_LIMITS.questionsMax} onClick={() => change({ ...draft, questions: [...draft.questions, emptyQuestion()] })}>
            <Plus size={16} aria-hidden="true" />
            {t("facility.g2bAssess.editor.addQuestion")}
          </Button>
        </div>
        {draft.questions.map((question, index) => (
          <QuestionEditor key={question.key} no={index + 1} question={question} errorOf={errorOf} canRemove={draft.questions.length > ASSESS_LIMITS.questionsMin} onChange={setQuestion} onRemove={() => change({ ...draft, questions: draft.questions.filter((item) => item.key !== question.key) })} />
        ))}
        {countError ? <p className="pc-field__error" role="alert">{countError}</p> : null}
      </section>
      <BandEditor bands={draft.bands} errorOf={errorOf} onChange={(bands) => change({ ...draft, bands })} />
      <div className="pc-assess-sums" role="status" aria-label={t("facility.g2bAssess.editor.sample")}>
        <p><strong>{t("facility.g2bAssess.editor.maxScore", { score: maxScoreOf(input.questions) })}</strong></p>
        <SampleLine name="sampleFirst" sample={sample.first} />
        <SampleLine name="sampleHighest" sample={sample.highest} />
      </div>
      {error ? <OrgErrorNotice error={error} /> : null}
      <div className="pc-dialog__actions">
        <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
        <Button type="submit" isLoading={isPending}>{t("facility.g2bAssess.editor.save")}</Button>
      </div>
    </form>
  );
}
