import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { OptionDraft } from "../../../lib/facility/assessments";
import { ASSESS_LIMITS } from "../../../types/facilityG2bAssess";
import { Button } from "../../ui/Button";
import { TextField } from "../../ui/TextField";

interface OptionRowProps {
  /** 1-based places, for the labels. */
  questionNo: number;
  optionNo: number;
  option: OptionDraft;
  errorOf: (path: string) => string | null;
  canRemove: boolean;
  onChange: (option: OptionDraft) => void;
  onRemove: () => void;
}

/** One answer of a question: its text and the whole number it counts for. */
export function OptionRow({ questionNo, optionNo, option, errorOf, canRemove, onChange, onRemove }: OptionRowProps) {
  const { t } = useTranslation("console");
  const place = { question: questionNo, option: optionNo };
  return (
    <div className="pc-assess-row">
      <TextField id={`assess-o-${option.key}`} label={t("facility.g2bAssess.editor.option", place)} value={option.label} maxLength={ASSESS_LIMITS.optionLabel} error={errorOf(`o:${option.key}`)} onChange={(event) => onChange({ ...option, label: event.target.value })} />
      <TextField id={`assess-s-${option.key}`} label={t("facility.g2bAssess.editor.score")} aria-label={t("facility.g2bAssess.editor.scoreOf", place)} inputMode="numeric" value={option.score} maxLength={2} error={errorOf(`o:${option.key}:score`)} onChange={(event) => onChange({ ...option, score: event.target.value })} />
      <Button variant="ghost" size="sm" className="pc-assess-remove" disabled={!canRemove} aria-label={t("facility.g2bAssess.editor.removeOption", place)} onClick={onRemove}>
        <Trash2 size={16} aria-hidden="true" />
      </Button>
    </div>
  );
}
