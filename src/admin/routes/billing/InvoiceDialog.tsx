import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Dialog } from "../../../console/components/ui/Dialog";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { errorKey } from "../../errors";
import { money, monthName } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminAction } from "../../services/useAdmin";
import type { BillingRow } from "./model";

interface InvoiceDialogProps {
  call: AdminCall;
  row: BillingRow;
  month: string;
  onClose: () => void;
}

export function InvoiceDialog({ call, row, month, onClose }: InvoiceDialogProps) {
  const { t } = useTranslation();
  const [invoiceNo, setInvoiceNo] = useState(row.invoiceNo ?? "");
  const [invoicedAt, setInvoicedAt] = useState(row.invoicedAt ?? "");
  const [paidAt, setPaidAt] = useState(row.paidAt ?? "");
  const [note, setNote] = useState(row.note ?? "");
  const save = useAdminAction(call);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = {
      orgId: row.orgId, month, invoiceNo: invoiceNo.trim() || null, invoicedAt: invoicedAt || null,
      paidAt: invoicedAt ? paidAt || null : null, note: note.trim() || null,
    };
    save.mutate({ action: "billing.save_invoice", input }, { onSuccess: onClose });
  };
  return (
    <Dialog title={row.orgName} onClose={onClose}>
      <form className="pc-form" onSubmit={submit}>
        <p>{monthName(month)} · {money(row.total ?? row.amount, row.currency)}</p>
        <TextField id="invoice-no" label={t("billing.col.invoiceNo")} value={invoiceNo} maxLength={60} onChange={(event) => setInvoiceNo(event.target.value)} />
        <TextField id="invoice-date" type="date" label={t("billing.col.invoicedAt")} value={invoicedAt} onChange={(event) => setInvoicedAt(event.target.value)} />
        <TextField id="invoice-paid" type="date" label={t("billing.col.paidAt")} hint={t("billing.paidHint")} value={invoicedAt ? paidAt : ""} disabled={!invoicedAt} onChange={(event) => setPaidAt(event.target.value)} />
        <TextField id="invoice-note" label={t("leads.note")} value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} />
        {save.error ? <Notice tone="error">{t(errorKey(save.error))}</Notice> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={save.isPending}>{t("common.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
