import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { carePlanInput, type CarePlanDraft, type CarePlanField } from "../../../lib/facility/gaps2";
import { saveCarePlanItem } from "../../../services/facility/care";
import { CARE_CATEGORIES, CARE_LIMITS, type CarePlanItem } from "../../../types/facilityGaps2";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { SelectField } from "../../ui/SelectField";
import { OrgErrorNotice } from "../../ui/states";
import { TextField } from "../../ui/TextField";

interface CarePlanItemDialogProps { orgPatientId: string; item: CarePlanItem | null; onClose: () => void }

/** A care plan item, new or changed. The category of a saved item stays. */
export function CarePlanItemDialog({ orgPatientId, item, onClose }: CarePlanItemDialogProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [draft, setDraft] = useState<CarePlanDraft>({ category: item?.category ?? "", title: item?.title ?? "", timesPerDay: String(item?.timesPerDay ?? 1), targetMl: item?.targetMl != null ? String(item.targetMl) : "", note: item?.note ?? "" });
  const [problems, setProblems] = useState<readonly CarePlanField[]>([]);
  const { run, isPending, error, reset } = useOrgAction();
  const set = (key: keyof CarePlanDraft, value: string) => {
    setDraft((before) => ({ ...before, [key]: value }));
    setProblems((before) => before.filter((field) => field !== key));
    reset();
  };
  const errorOf = (field: CarePlanField, key = "facility.validation.required") => (problems.includes(field) ? t(key, CARE_LIMITS) : null);
  const submit = async () => {
    if (isPending) return;
    const parsed = carePlanInput(draft);
    setProblems(parsed.problems);
    if (!parsed.input) return;
    const input = parsed.input;
    const result = await run(() => saveCarePlanItem(orgPatientId, item?.id ?? null, input), [facilityKeys.carePlan(orgId, orgPatientId), facilityKeys.careDayOf(orgId)]);
    if (result.ok) onClose();
  };
  return (
    <Dialog title={t(item ? "facility.dailyCare.plan.editTitle" : "facility.dailyCare.plan.addTitle")} onClose={onClose} isLocked={isPending}>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {item ? (
          <p className="pc-caption">{t(`facility.dailyCare.category.${item.category}`)}</p>
        ) : (
          <SelectField id="care-item-category" label={t("facility.dailyCare.plan.category")} value={draft.category} options={[{ value: "", label: t("facility.g2.choose") }, ...CARE_CATEGORIES.map((value) => ({ value: value as string, label: t(`facility.dailyCare.category.${value}`) }))]} error={errorOf("category")} onChange={(value) => set("category", value)} />
        )}
        <TextField id="care-item-title" label={t("facility.dailyCare.plan.title")} value={draft.title} maxLength={CARE_LIMITS.title} error={errorOf("title")} onChange={(event) => set("title", event.target.value)} />
        <div className="pc-pair">
          <TextField id="care-item-times" type="number" inputMode="numeric" min={CARE_LIMITS.timesMin} max={CARE_LIMITS.timesMax} label={t("facility.dailyCare.plan.timesPerDay")} value={draft.timesPerDay} error={errorOf("timesPerDay", "facility.dailyCare.plan.timesInvalid")} onChange={(event) => set("timesPerDay", event.target.value)} />
          {draft.category === "fluid" ? <TextField id="care-item-target" type="number" inputMode="numeric" min={CARE_LIMITS.mlMin} max={CARE_LIMITS.mlMax} label={t("facility.dailyCare.plan.targetMl")} value={draft.targetMl} error={errorOf("targetMl", "facility.dailyCare.plan.targetInvalid")} onChange={(event) => set("targetMl", event.target.value)} /> : null}
        </div>
        <TextField id="care-item-note" label={t("facility.dailyCare.plan.note")} value={draft.note} maxLength={CARE_LIMITS.note} onChange={(event) => set("note", event.target.value)} />
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t("facility.g2.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
