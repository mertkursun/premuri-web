import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Link } from "../../components/Link";
import { Table, type Column } from "../../components/Table";
import { dash, day, money, monthName } from "../../format";
import type { AdminCall } from "../../services/call";
import { InvoiceDialog } from "./InvoiceDialog";
import type { BillingRow } from "./model";

interface InvoiceTableProps {
  call: AdminCall;
  rows: readonly BillingRow[];
  /** The chosen month; the unpaid list carries one per row. */
  month?: string;
  isEstimate?: boolean;
}

export function InvoiceTable({ call, rows, month, isEstimate = false }: InvoiceTableProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<BillingRow | null>(null);
  const columns: Column<BillingRow>[] = [
    {
      id: "org",
      label: t("orgs.col.name"),
      cell: (row) => (row.orgExists ? <Link className="pc-row-link" href={`/kurumlar/${row.orgId}`}>{row.orgName}</Link> : row.orgName),
    },
    ...(month
      ? [
          { id: "people", label: t("billing.col.people"), isNumber: true, cell: (row: BillingRow) => row.patientMonths ?? dash },
          { id: "unit", label: t("billing.col.unit"), isNumber: true, cell: (row: BillingRow) => money(row.unitPrice, row.currency) },
          { id: "net", label: t("billing.col.net"), isNumber: true, cell: (row: BillingRow) => money(row.net, row.currency) },
          { id: "vat", label: t("billing.col.vat"), isNumber: true, cell: (row: BillingRow) => money(row.vat, row.currency) },
        ]
      : [{ id: "month", label: t("billing.month"), cell: (row: BillingRow) => monthName(row.month ?? "") }]),
    { id: "total", label: t("billing.col.total"), isNumber: true, cell: (row) => money(row.total ?? row.amount, row.currency) },
    { id: "no", label: t("billing.col.invoiceNo"), cell: (row) => row.invoiceNo ?? dash },
    { id: "invoiced", label: t("billing.col.invoicedAt"), cell: (row) => day(row.invoicedAt) },
    { id: "paid", label: t("billing.col.paidAt"), cell: (row) => day(row.paidAt) },
    ...(isEstimate
      ? []
      : [{
          id: "edit",
          label: t("billing.col.edit"),
          cell: (row: BillingRow) => (
            <Button variant="outline" size="sm" aria-label={t("billing.editFor", { name: row.orgName })} onClick={() => setOpen(row)}>{t("billing.edit")}</Button>
          ),
        }]),
  ];
  return (
    <>
      <Table caption={t("billing.title")} columns={columns} rows={rows} rowKey={(row) => `${row.orgId}-${row.month ?? ""}`} />
      {open ? <InvoiceDialog call={call} row={open} month={month ?? open.month ?? ""} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
