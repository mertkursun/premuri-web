import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Dialog } from "../../../console/components/ui/Dialog";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { SelectField } from "../../../console/components/ui/SelectField";
import { errorKey } from "../../errors";
import type { AdminCall } from "../../services/call";
import { useAdminAction } from "../../services/useAdmin";
import { CURRENCIES, parseUnitPrice, type Item, type Price } from "./model";

const THRESHOLD = /^\d{1,8}$/;

interface PriceDialogProps {
  call: AdminCall;
  item: Item;
  price: Price | undefined;
  onClose: () => void;
}

export function PriceDialog({ call, item, price, onClose }: PriceDialogProps) {
  const { t } = useTranslation();
  const save = useAdminAction(call);
  const [amount, setAmount] = useState(price?.unitPrice == null ? "" : String(price.unitPrice).replace(".", ","));
  const [currency, setCurrency] = useState<string>(price?.currency ?? "TRY");
  const [threshold, setThreshold] = useState(price?.monthlyThreshold == null ? "" : String(price.monthlyThreshold));

  const unitPrice = amount.trim() === "" ? null : parseUnitPrice(amount);
  const isAmountBad = amount.trim() !== "" && unitPrice === null;
  const isThresholdBad = threshold !== "" && !THRESHOLD.test(threshold);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isAmountBad || isThresholdBad || save.isPending) return;
    const monthlyThreshold = threshold === "" ? null : Number(threshold);
    save.mutate({ action: "costs.set_price", input: { item, unitPrice, currency, monthlyThreshold } }, { onSuccess: onClose });
  };

  return (
    <Dialog title={t("costs.editTitle", { item: t(`costs.item.${item}`) })} onClose={onClose} isLocked={save.isPending}>
      <form className="pc-form" onSubmit={submit}>
        <TextField id="cost-price" label={t("costs.unitPrice")} hint={t("costs.priceHint")} value={amount} inputMode="decimal" error={isAmountBad ? t("costs.priceInvalid") : null} onChange={(event) => setAmount(event.target.value)} />
        <SelectField id="cost-currency" label={t("costs.currency")} value={currency} options={CURRENCIES.map((value) => ({ value, label: value }))} onChange={setCurrency} />
        <TextField id="cost-threshold" label={t("costs.threshold")} hint={t("costs.thresholdHint")} value={threshold} inputMode="numeric" error={isThresholdBad ? t("costs.thresholdInvalid") : null} onChange={(event) => setThreshold(event.target.value)} />
        {save.error ? <Notice tone="error">{t(errorKey(save.error))}</Notice> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" onClick={onClose} disabled={save.isPending}>{t("common.cancel")}</Button>
          <Button type="submit" disabled={isAmountBad || isThresholdBad} isLoading={save.isPending}>{t("common.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
