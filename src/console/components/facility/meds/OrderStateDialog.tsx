import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useNow } from "../../../hooks/useNow";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { allowedModes, reviewDayError } from "../../../lib/facility/orderForm";
import { localDay } from "../../../lib/format";
import { setOrderMode, setOrderStatus } from "../../../services/facility/orders";
import type { OrgResult } from "../../../services/orgSession";
import { ORDER_STATUSES, type AdminMode, type MedOrder, type MedOrderRow, type OrderStatus } from "../../../types/facilityMeds";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { SelectField } from "../../ui/SelectField";
import { OrgErrorNotice } from "../../ui/states";
import { TextField } from "../../ui/TextField";

/**
 * Status (active, held, stopped) and who gives the medication (resident, reminded, staff) of an existing order.
 * Only what changed is sent; "the resident takes it" needs the day it is reviewed again.
 */
export function OrderStateDialog({ row, order, onClose }: { row: MedOrderRow; order: MedOrder; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId, timeZone } = useOrgScope();
  const today = localDay(useNow(), timeZone);
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [mode, setMode] = useState<AdminMode>(order.adminMode);
  const [reviewDay, setReviewDay] = useState(order.selfReviewDueOn ?? "");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const { run, isPending, error } = useOrgAction();
  const isModeChanged = mode !== order.adminMode || (mode === "self" && reviewDay !== (order.selfReviewDueOn ?? ""));
  const isChanged = status !== order.status || isModeChanged;
  const submit = async () => {
    if (isPending || !isChanged) return;
    const dayFault = mode === "self" && isModeChanged ? reviewDayError(reviewDay, today) : null;
    setReviewError(dayFault);
    if (dayFault) return;
    const write = async (): Promise<OrgResult<true>> => {
      const first = status !== order.status ? await setOrderStatus(row.medicationId, status) : null;
      if (first && !first.ok) return first;
      return isModeChanged ? setOrderMode(row.medicationId, mode, reviewDay) : { ok: true, data: true };
    };
    const result = await run(write, [facilityKeys.medOrdersOf(orgId)]);
    if (result.ok) onClose();
  };
  return (
    <Dialog title={t("facility.meds.state.title", { medication: row.name })} onClose={onClose} isLocked={isPending}>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <p className="pc-caption">{row.residentName}</p>
        <SelectField id="order-status" label={t("facility.meds.state.status")} value={status} hint={t(`facility.meds.state.statusHint.${status}`)} options={ORDER_STATUSES.map((value) => ({ value, label: t(`facility.meds.orderStatus.${value}`) }))} onChange={setStatus} />
        <SelectField
          id="order-mode"
          label={t("facility.meds.state.mode")}
          value={mode}
          hint={order.isControlled ? t("facility.meds.state.controlledNote") : t(`facility.meds.state.modeHint.${mode}`)}
          options={allowedModes(order).map((value) => ({ value, label: t(`facility.meds.mode.${value}`) }))}
          onChange={setMode}
        />
        {mode === "self" ? (
          <TextField id="order-review" type="date" label={t("facility.meds.state.reviewDay")} value={reviewDay} hint={t("facility.meds.state.reviewHint")} error={reviewError ? t(`facility.validation.${reviewError}`) : null} onChange={(event) => setReviewDay(event.target.value)} />
        ) : null}
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending} disabled={!isChanged}>{t("facility.meds.state.submit")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
