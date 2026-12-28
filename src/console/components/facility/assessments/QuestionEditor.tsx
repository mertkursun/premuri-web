import { Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { emptyOption, type OptionDraft, type QuestionDraft } from "../../../lib/facility/assessments";
import { ASSESS_LIMITS } from "../../../types/facilityG2bAssess";
import { Button } from "../../ui/Button";
import { TextField } from "../../ui/TextField";
import { OptionRow } from "./OptionRow";

interface QuestionEditorProps {
  /** 1-based place, for the labels. */
  no: number;
  question: QuestionDraft;
  errorOf: (path: string) => string | null;
  canRemove: boolean;
  onChange: (question: QuestionDraft) => void;
  onRemove: () => void;
}

/** One question with its two to eight answers. */
export function QuestionEditor({ no, question, errorOf, canRemove, onChange, onRemove }: QuestionEditorProps) {
  const { t } = useTranslation("console");
  const setOption = (next: OptionDraft) => onChange({ ...question, options: question.options.map((option) => (option.key === next.key ? next : option)) });
  const countError = errorOf(`q:${question.key}:options`);
  return (
    <fieldset className="pc-assess-group pc-assess-question">
      <legend className="pc-sr">{t("facility.g2bAssess.editor.question", { n: no })}</legend>
      <div className="pc-assess-question__top">
        <TextField id={`assess-q-${question.key}`} label={t("facility.g2bAssess.editor.question", { n: no })} value={question.text} maxLength={ASSESS_LIMITS.questionText} error={errorOf(`q:${question.key}`)} onChange={(event) => onChange({ ...question, text: event.target.value })} />
        <Button variant="ghost" size="sm" className="pc-assess-remove" disabled={!canRemove} aria-label={t("facility.g2bAssess.editor.removeQuestion", { n: no })} onClick={onRemove}>
          <Trash2 size={16} aria-hidden="true" />
        </Button>
      </div>
      {question.options.map((option, index) => (
        <OptionRow
          key={option.key}
          questionNo={no}
          optionNo={index + 1}
          option={option}
          errorOf={errorOf}
          canRemove={question.options.length > ASSESS_LIMITS.optionsMin}
          onChange={setOption}
          onRemove={() => onChange({ ...question, options: question.options.filter((item) => item.key !== option.key) })}
        />
      ))}
      {countError ? <p className="pc-field__error" role="alert">{countError}</p> : null}
      <div>
        <Button variant="outline" size="sm" disabled={question.options.length >= ASSESS_LIMITS.optionsMax} aria-label={t("facility.g2bAssess.editor.addOptionTo", { n: no })} onClick={() => onChange({ ...question, options: [...question.options, emptyOption()] })}>
          <Plus size={16} aria-hidden="true" />
          {t("facility.g2bAssess.editor.addOption")}
        </Button>
      </div>
    </fieldset>
  );
}
