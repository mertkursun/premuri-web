import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { planRefreshKeys } from "../../../../hooks/facility/carePlanVersionQueries";
import { useNow } from "../../../../hooks/useNow";
import { useOrgAction } from "../../../../hooks/useOrgAction";
import { useOrgScope } from "../../../../hooks/useOrgScope";
import { emptyRow, isReviewDayOk, itemsOfLive, planRowsInput, rowOfItem, type PlanRow } from "../../../../lib/facility/careGap";
import type { CarePlanField } from "../../../../lib/facility/gaps2";
import { addDays, localDay } from "../../../../lib/format";
import { discardPlanDraft, savePlanDraft } from "../../../../services/facility/carePlanVersions";
import { PLAN_LIMITS, type PlanDraft } from "../../../../types/facilityG2bCare";
import type { CarePlan } from "../../../../types/facilityGaps2";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { Notice } from "../../../ui/Notice";
import { OrgErrorNotice } from "../../../ui/states";
import { TextField } from "../../../ui/TextField";
import { PlanDraftRow } from "./PlanDraftRow";

interface PlanDraftEditorProps { plan: CarePlan; draft: PlanDraft | null; onClose: () => void }

/** The draft of the next version: starts from the live items (each keeps its id), changes nothing live until approved. */
export function PlanDraftEditor({ plan, draft, onClose }: PlanDraftEditorProps) {
  const { t } = useTranslation("console");
  const { orgId, timeZone, format } = useOrgScope();
  const today = localDay(useNow(), timeZone);
  const [rows, setRows] = useState<readonly PlanRow[]>(() => (draft?.items ?? itemsOfLive(plan.items)).map((item, index) => rowOfItem(item, `r${index}`)));
  /* Keys of added rows count on from the first ones, so a removed row's key is never used again. */
  const [added, setAdded] = useState(rows.length);
  const [reviewDueOn, setReviewDueOn] = useState(draft?.reviewDueOn ?? "");
  const [problems, setProblems] = useState<Record<string, CarePlanField[]>>({});
  const [isReviewBad, setIsReviewBad] = useState(false);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const { run, isPending, error, reset } = useOrgAction();
  const keys = [...planRefreshKeys(orgId, plan.orgPatientId)];

  const change = (key: string, field: keyof PlanRow, value: string) => {
    setRows((before) => before.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
    setProblems((before) => ({ ...before, [key]: (before[key] ?? []).filter((name) => name !== field) }));
    reset();
  };
  const save = async () => {
    if (isPending) return;
    const parsed = planRowsInput(rows);
    const isReviewOk = isReviewDayOk(reviewDueOn, today);
    setProblems(parsed.problems);
    setIsReviewBad(!isReviewOk);
    if (!parsed.items || !isReviewOk) return;
    const items = parsed.items;
    const result = await run(() => savePlanDraft(plan.orgPatientId, items, reviewDueOn || null), keys);
    if (result.ok) onClose();
  };
  const discard = async () => {
    if (isPending || !draft) return;
    const result = await run(() => discardPlanDraft(draft.planId), keys);
    if (result.ok) onClose();
  };

  return (
    <Dialog title={t(draft ? "facility.g2bCare.draft.editTitle" : "facility.g2bCare.draft.newTitle")} onClose={onClose} isLocked={isPending} isWide>
      <form className="pc-form" noValidate onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <p className="pc-caption">{t("facility.g2bCare.draft.hint")}</p>
        {rows.length === 0 ? <p className="pc-caption">{t("facility.g2bCare.plan.noItems")}</p> : null}
        <ul className="pc-g2b-draftrows">
          {rows.map((row, index) => (
            <PlanDraftRow key={row.key} row={row} index={index} problems={problems[row.key] ?? []} isLocked={isPending} onChange={(field, value) => change(row.key, field, value)} onRemove={() => setRows((before) => before.filter((other) => other.key !== row.key))} />
          ))}
        </ul>
        <div className="pc-g2b-draftfoot">
          <Button size="sm" variant="outline" disabled={isPending || rows.length >= PLAN_LIMITS.items} onClick={() => { setRows((before) => [...before, emptyRow(`r${added}`)]); setAdded(added + 1); }}><Plus size={16} aria-hidden="true" />{t("facility.dailyCare.plan.add")}</Button>
          <span className="pc-caption pc-num">{t("facility.g2bCare.draft.count", { count: rows.length, max: PLAN_LIMITS.items })}</span>
        </div>
        <TextField id="plan-review-due" className="pc-g2b-review" type="date" min={today} max={addDays(today, PLAN_LIMITS.reviewDays)} label={t("facility.g2bCare.draft.reviewDueOn")} value={reviewDueOn} error={isReviewBad ? t("facility.g2bCare.draft.reviewInvalid", { from: format.day(today), to: format.day(addDays(today, PLAN_LIMITS.reviewDays)) }) : null} onChange={(event) => { setReviewDueOn(event.target.value); setIsReviewBad(false); reset(); }} />
        {error ? <OrgErrorNotice error={error} /> : null}
        {isDiscarding ? (
          <Notice tone="warning" action={<Button size="sm" variant="danger-outline" isLoading={isPending} onClick={() => void discard()}>{t("facility.g2bCare.draft.discardConfirm")}</Button>}>
            {t("facility.g2bCare.draft.discardAsk")}
          </Notice>
        ) : null}
        <div className="pc-dialog__actions">
          {draft && !isDiscarding ? <Button variant="danger-outline" disabled={isPending} onClick={() => setIsDiscarding(true)}>{t("facility.g2bCare.draft.discard")}</Button> : null}
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending && !isDiscarding}>{t("facility.g2bCare.draft.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
