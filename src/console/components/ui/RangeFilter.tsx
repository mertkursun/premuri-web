import { useTranslation } from "react-i18next";
import type { DayRangeState } from "../../hooks/useDayRange";
import { RANGE_PRESETS } from "../../lib/dateRange";
import { SelectField } from "./SelectField";
import { TextField } from "./TextField";

export function RangeFilter({ id, state }: { id: string; state: DayRangeState }) {
  const { t } = useTranslation("console");
  const { draft } = state;
  return (
    <>
      <SelectField id={`${id}-range`} label={t("range.label")} value={state.preset} options={RANGE_PRESETS.map((value) => ({ value, label: t(`range.${value}`) }))} onChange={state.choose} />
      {state.preset === "custom" ? (
        <>
          <TextField id={`${id}-from`} type="date" label={t("range.from")} value={draft.from} max={draft.to} onChange={(event) => state.apply({ ...draft, from: event.target.value })} />
          <TextField id={`${id}-to`} type="date" label={t("range.to")} value={draft.to} min={draft.from} error={state.isValid ? null : t("range.invalid")} onChange={(event) => state.apply({ ...draft, to: event.target.value })} />
        </>
      ) : null}
    </>
  );
}
