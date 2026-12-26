import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { draftOf, ORDER_LIMITS, validateOrder, type OrderDraft } from "../../../lib/facility/orderForm";
import type { FieldErrors } from "../../../lib/facility/forms";
import { saveOrder } from "../../../services/facility/orders";
import { ORDER_ROUTES, type MedOrderRow, type OrderRoute } from "../../../types/facilityMeds";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { SelectField } from "../../ui/SelectField";
import { OrgErrorNotice } from "../../ui/states";
import { Switch } from "../../ui/Switch";
import { TextField } from "../../ui/TextField";
import { OrderPrnFields } from "./OrderPrnFields";

/** Enters or replaces the order of one medication. Every save clears the verification: the dialog says so before the button. */
export function OrderDialog({ row, onClose }: { row: MedOrderRow; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [draft, setDraft] = useState<OrderDraft>(() => draftOf(row.order));
  const [errors, setErrors] = useState<FieldErrors<OrderDraft>>({});
  const { run, isPending, error } = useOrgAction();
  const set = <K extends keyof OrderDraft>(key: K, value: OrderDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const message = (key: keyof OrderDraft, values: Record<string, number> = {}) => (errors[key] ? t(`facility.validation.${errors[key]}`, values) : null);
  /* An order left to the resident cannot become controlled (`ORDER_SELF_NOT_ALLOWED`): said here, before the server does. */
  const isSelf = row.order?.adminMode === "self";
  const submit = async () => {
    if (isPending) return;
    const checked = validateOrder(draft);
    setErrors(checked.errors);
    if (!checked.value) return;
    const value = checked.value;
    const result = await run(() => saveOrder(row.medicationId, value), [facilityKeys.medOrdersOf(orgId)]);
    if (result.ok) onClose();
  };
  const dateField = (key: "orderedOn" | "startsOn" | "endsOn") => (
    <TextField id={`order-${key}`} type="date" label={t(`facility.meds.order.${key}`)} value={draft[key]} error={message(key)} onChange={(event) => set(key, event.target.value)} />
  );
  return (
    <Dialog title={t(row.order ? "facility.meds.order.editTitle" : "facility.meds.order.enterTitle", { medication: row.name })} onClose={onClose} isLocked={isPending} isWide>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <p className="pc-caption">{[row.residentName, row.dosage].filter(Boolean).join(" · ")}</p>
        <div className="pc-meds__pair">
          <TextField id="order-prescriber" label={t("facility.meds.order.prescriber")} value={draft.prescriberName} autoComplete="off" hint={t("facility.fields.optional")} error={message("prescriberName", { max: ORDER_LIMITS.prescriber })} onChange={(event) => set("prescriberName", event.target.value)} />
          {dateField("orderedOn")}
        </div>
        <div className="pc-meds__pair">
          <SelectField<OrderRoute | "">
            id="order-route"
            label={t("facility.meds.order.route")}
            value={draft.route}
            options={[{ value: "", label: t("facility.meds.order.routeNone") }, ...ORDER_ROUTES.map((route) => ({ value: route, label: t(`facility.meds.route.${route}`) }))]}
            onChange={(value) => set("route", value)}
          />
          <TextField id="order-indication" label={t("facility.meds.order.indication")} value={draft.indication} autoComplete="off" hint={t("facility.fields.optional")} error={message("indication", { max: ORDER_LIMITS.indication })} onChange={(event) => set("indication", event.target.value)} />
        </div>
        <div className="pc-meds__pair">
          {dateField("startsOn")}
          {dateField("endsOn")}
        </div>
        <Switch label={t("facility.meds.order.isPrn")} hint={t("facility.meds.order.isPrnHint")} isOn={draft.isPrn} onChange={(isOn) => set("isPrn", isOn)} />
        {draft.isPrn ? <OrderPrnFields draft={draft} errors={errors} onChange={set} /> : null}
        <Switch label={t("facility.meds.order.isControlled")} hint={t(isSelf ? "facility.meds.order.controlledSelf" : "facility.meds.order.isControlledHint")} isOn={draft.isControlled} isDisabled={isSelf} onChange={(isOn) => set("isControlled", isOn)} />
        <Switch label={t("facility.meds.order.requiresWitness")} hint={draft.isControlled ? t("facility.meds.order.witnessAlways") : undefined} isOn={draft.isControlled || draft.requiresWitness} isDisabled={draft.isControlled} onChange={(isOn) => set("requiresWitness", isOn)} />
        <p className="pc-caption">{t("facility.meds.order.saveNote")}</p>
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t("facility.meds.order.submit")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
