import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Dialog } from "../../../console/components/ui/Dialog";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { SelectField } from "../../../console/components/ui/SelectField";
import { parseAmount, today } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import type { Contract, PricePlan } from "./model";

export interface ContractInput {
  planCode: string;
  currency: string;
  patientPrice: number | null;
  seatPrice: number | null;
  seatLimit: number;
  startsOn: string;
  endsOn: string | null;
  graceDays: number;
}

interface ContractDialogProps {
  call: AdminCall;
  latest: Contract | undefined;
  onSubmit: (input: ContractInput) => void;
  onClose: () => void;
}

const optionalAmount = (value: string) => (value.trim() === "" ? null : parseAmount(value));

/** A new price or term. Empty prices mean "the plan's price". */
export function ContractDialog({ call, latest, onSubmit, onClose }: ContractDialogProps) {
  const { t } = useTranslation();
  const plans = useAdminQuery<{ plans: PricePlan[] }>(call, "orgs.plans").data?.plans ?? [];
  const [form, setForm] = useState({
    plan: latest ? `${latest.planCode}|${latest.currency}` : "",
    patientPrice: "", seatPrice: "", seatLimit: String(latest?.seatLimit ?? ""), startsOn: today(), endsOn: "",
    graceDays: String(latest?.graceDays ?? 14),
  });
  const [isInvalid, setIsInvalid] = useState(false);
  const change = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));
  const choices = [...new Set(plans.map((p) => `${p.code}|${p.currency}`))];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const [planCode = "", currency = ""] = form.plan.split("|");
    const patientPrice = optionalAmount(form.patientPrice);
    const seatPrice = optionalAmount(form.seatPrice);
    const isBad = !planCode || !currency || !form.startsOn || !/^\d+$/.test(form.seatLimit) || !/^\d+$/.test(form.graceDays)
      || Number(form.graceDays) > 60 || (form.patientPrice.trim() !== "" && patientPrice === null)
      || (form.seatPrice.trim() !== "" && seatPrice === null) || (form.endsOn !== "" && form.endsOn < form.startsOn);
    setIsInvalid(isBad);
    if (isBad) return;
    onSubmit({
      planCode, currency, patientPrice, seatPrice, seatLimit: Number(form.seatLimit), startsOn: form.startsOn,
      endsOn: form.endsOn || null, graceDays: Number(form.graceDays),
    });
  };
  const field = (name: keyof typeof form, type = "text") => (
    <TextField id={`contract-${name}`} type={type} label={t(`create.field.${name}`)} value={form[name]} onChange={(event) => change({ [name]: event.target.value })} />
  );

  return (
    <Dialog title={t("contract.new")} onClose={onClose}>
      <form className="pc-form" onSubmit={submit} noValidate>
        <p>{t("contract.lead")}</p>
        <SelectField id="contract-plan" label={t("contract.plan")} value={form.plan} onChange={(plan) => change({ plan })}
          options={[{ value: "", label: t("common.choose") }, ...choices.map((value) => ({ value, label: value.replace("|", " · ") }))]} />
        {field("patientPrice")}
        {field("seatPrice")}
        {field("seatLimit")}
        {field("startsOn", "date")}
        {field("endsOn", "date")}
        {field("graceDays")}
        {isInvalid ? <Notice tone="error">{t("create.fix")}</Notice> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit">{t("common.continue")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
