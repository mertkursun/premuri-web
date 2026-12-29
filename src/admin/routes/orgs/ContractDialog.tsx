import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Dialog } from "../../../console/components/ui/Dialog";
import { Notice } from "../../../console/components/ui/Notice";
import { SelectField } from "../../../console/components/ui/SelectField";
import { TextField } from "../../../console/components/ui/TextField";
import { parseAmount, today } from "../../format";
import { CURRENCIES, isCount } from "./createModel";
import type { Contract } from "./model";

export interface ContractInput {
  currency: string;
  patientPrice: number;
  seatLimit: number;
  startsOn: string;
  endsOn: string | null;
  graceDays: number;
}

interface ContractDialogProps {
  latest: Contract | undefined;
  onSubmit: (input: ContractInput) => void;
  onClose: () => void;
}

/** A new price per person or a new term. */
export function ContractDialog({ latest, onSubmit, onClose }: ContractDialogProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    currency: latest?.currency ?? "TRY",
    patientPrice: latest && !latest.isTrial ? String(latest.patientPrice).replace(".", ",") : "",
    seatLimit: String(latest && !latest.isTrial ? latest.seatLimit : 100), startsOn: today(), endsOn: "",
    graceDays: String(latest?.graceDays ?? 14),
  });
  const [isInvalid, setIsInvalid] = useState(false);
  const change = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const patientPrice = parseAmount(form.patientPrice);
    if (patientPrice === null || !form.startsOn || !isCount(form.seatLimit, 10_000) || !isCount(form.graceDays, 60)
      || (form.endsOn !== "" && form.endsOn < form.startsOn)) {
      setIsInvalid(true);
      return;
    }
    onSubmit({
      currency: form.currency, patientPrice, seatLimit: Number(form.seatLimit), startsOn: form.startsOn,
      endsOn: form.endsOn || null, graceDays: Number(form.graceDays),
    });
  };
  const field = (name: keyof typeof form, type = "text", hint?: string) => (
    <TextField id={`contract-${name}`} type={type} label={t(`create.field.${name}`)} hint={hint} value={form[name]} onChange={(event) => change({ [name]: event.target.value })} />
  );

  return (
    <Dialog title={t("contract.new")} onClose={onClose}>
      <form className="pc-form" onSubmit={submit} noValidate>
        {field("patientPrice", "text", t("create.priceHint"))}
        <SelectField id="contract-currency" label={t("create.field.currency")} value={form.currency} onChange={(currency) => change({ currency })}
          options={[...new Set([...CURRENCIES, form.currency])].map((value) => ({ value, label: value }))} />
        {field("startsOn", "date")}
        {field("endsOn", "date", t("create.endsHint"))}
        {field("seatLimit")}
        {field("graceDays")}
        {isInvalid ? <Notice tone="error">{t("contract.fix")}</Notice> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit">{t("common.continue")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
