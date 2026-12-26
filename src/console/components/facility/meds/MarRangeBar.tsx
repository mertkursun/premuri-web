import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MAR_MAX_DAYS, MAR_SPANS, marRangeError, spanRange, type MarRange, type MarSpan } from "../../../lib/facility/mar";
import { Button } from "../../ui/Button";
import { Segment } from "../../ui/Segment";
import { TextField } from "../../ui/TextField";

interface MarRangeBarProps { today: string; range: MarRange; onChange: (range: MarRange) => void }

/**
 * The days of the chart: the last 7, 14 or 31 days at one press, or two dates and "Show". A range is asked for only
 * when it is valid (each question is a read of a resident's record on the server).
 */
export function MarRangeBar({ today, range, onChange }: MarRangeBarProps) {
  const { t } = useTranslation("console");
  const [draft, setDraft] = useState<MarRange>(range);
  const [fault, setFault] = useState<ReturnType<typeof marRangeError>>(null);
  const span = MAR_SPANS.find((value) => { const preset = spanRange(today, value); return preset.from === range.from && preset.to === range.to; }) ?? null;
  const apply = (next: MarRange) => {
    const found = marRangeError(next, today);
    setFault(found);
    setDraft(next);
    if (!found) onChange(next);
  };
  return (
    <form
      className="pc-mar__range pc-noprint"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        apply(draft);
      }}
    >
      <Segment<MarSpan> label={t("facility.meds.mar.range.span")} value={span} options={MAR_SPANS.map((value) => ({ value, label: t("facility.meds.mar.range.days", { count: Number(value) }) }))} onChange={(value) => apply(spanRange(today, value))} />
      <TextField id="mar-from" type="date" label={t("facility.meds.mar.range.from")} value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} />
      <TextField id="mar-to" type="date" label={t("facility.meds.mar.range.to")} value={draft.to} error={fault ? t(`facility.meds.mar.range.${fault}`, { max: MAR_MAX_DAYS }) : null} onChange={(event) => setDraft({ ...draft, to: event.target.value })} />
      <Button type="submit" variant="outline" size="sm">{t("facility.meds.mar.range.show")}</Button>
    </form>
  );
}
