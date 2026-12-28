import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PlanRow } from "../../../../lib/facility/careGap";
import type { CarePlanField } from "../../../../lib/facility/gaps2";
import { CARE_CATEGORIES, CARE_LIMITS } from "../../../../types/facilityGaps2";
import { Button } from "../../../ui/Button";
import { SelectField } from "../../../ui/SelectField";
import { TextField } from "../../../ui/TextField";

interface PlanDraftRowProps { row: PlanRow; index: number; problems: readonly CarePlanField[]; isLocked: boolean; onChange: (key: keyof PlanRow, value: string) => void; onRemove: () => void }

/** One item of the draft. The category of an item that is already live stays, as on the server. */
export function PlanDraftRow({ row, index, problems, isLocked, onChange, onRemove }: PlanDraftRowProps) {
  const { t } = useTranslation("console");
  const errorOf = (field: CarePlanField, key = "facility.validation.required") => (problems.includes(field) ? t(key, CARE_LIMITS) : null);
  const id = (name: string) => `plan-row-${row.key}-${name}`;
  return (
    <li className="pc-g2b-draftrow">
      <div className="pc-g2b-draftrow__head">
        <strong>{t("facility.g2bCare.draft.itemN", { n: index + 1 })}{row.itemId ? ` · ${t(`facility.dailyCare.category.${row.category}`)}` : ""}</strong>
        <Button size="sm" variant="ghost" disabled={isLocked} aria-label={t("facility.g2bCare.draft.removeN", { n: index + 1 })} onClick={onRemove}><Trash2 size={16} aria-hidden="true" />{t("facility.g2bCare.draft.remove")}</Button>
      </div>
      <div className="pc-g2b-draftrow__fields">
        {row.itemId ? null : (
          <SelectField id={id("category")} label={t("facility.dailyCare.plan.category")} value={row.category} options={[{ value: "", label: t("facility.g2.choose") }, ...CARE_CATEGORIES.map((value) => ({ value: value as string, label: t(`facility.dailyCare.category.${value}`) }))]} error={errorOf("category")} onChange={(value) => onChange("category", value)} />
        )}
        <TextField id={id("title")} label={t("facility.dailyCare.plan.title")} value={row.title} maxLength={CARE_LIMITS.title} error={errorOf("title")} onChange={(event) => onChange("title", event.target.value)} />
        <TextField id={id("times")} type="number" inputMode="numeric" min={CARE_LIMITS.timesMin} max={CARE_LIMITS.timesMax} label={t("facility.dailyCare.plan.timesPerDay")} value={row.timesPerDay} error={errorOf("timesPerDay", "facility.dailyCare.plan.timesInvalid")} onChange={(event) => onChange("timesPerDay", event.target.value)} />
        {row.category === "fluid" ? <TextField id={id("target")} type="number" inputMode="numeric" min={CARE_LIMITS.mlMin} max={CARE_LIMITS.mlMax} label={t("facility.dailyCare.plan.targetMl")} value={row.targetMl} error={errorOf("targetMl", "facility.dailyCare.plan.targetInvalid")} onChange={(event) => onChange("targetMl", event.target.value)} /> : null}
        <TextField id={id("note")} label={t("facility.dailyCare.plan.note")} value={row.note} maxLength={CARE_LIMITS.note} onChange={(event) => onChange("note", event.target.value)} />
      </div>
    </li>
  );
}
