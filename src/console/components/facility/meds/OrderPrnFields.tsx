import { useTranslation } from "react-i18next";
import type { FieldErrors } from "../../../lib/facility/forms";
import { ORDER_LIMITS, type OrderDraft } from "../../../lib/facility/orderForm";
import { TextField } from "../../ui/TextField";

type PrnKey = "prnMinIntervalMin" | "prnMaxPerDay" | "prnFollowupAfterMin";
const RANGES: Record<PrnKey, { min: number; max: number }> = {
  prnMinIntervalMin: { min: ORDER_LIMITS.intervalMin, max: ORDER_LIMITS.intervalMax },
  prnMaxPerDay: { min: ORDER_LIMITS.perDayMin, max: ORDER_LIMITS.perDayMax },
  prnFollowupAfterMin: { min: ORDER_LIMITS.followupMin, max: ORDER_LIMITS.followupMax },
};
const KEYS = Object.keys(RANGES) as PrnKey[];

/** The limits of an as-needed order; each may stay empty. The allowed range is shown before anything is typed. */
export function OrderPrnFields({ draft, errors, onChange }: { draft: OrderDraft; errors: FieldErrors<OrderDraft>; onChange: (key: PrnKey, value: string) => void }) {
  const { t } = useTranslation("console");
  return (
    <fieldset className="pc-meds__group">
      <legend>{t("facility.meds.order.prnLegend")}</legend>
      {KEYS.map((key) => (
        <TextField
          key={key}
          id={`order-${key}`}
          label={t(`facility.meds.order.${key}`)}
          value={draft[key]}
          inputMode="numeric"
          autoComplete="off"
          hint={t("facility.meds.order.rangeHint", RANGES[key])}
          error={errors[key] ? t(`facility.validation.${errors[key]}`, RANGES[key]) : null}
          onChange={(event) => onChange(key, event.target.value)}
        />
      ))}
    </fieldset>
  );
}
