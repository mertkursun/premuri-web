export interface BillingRow {
  orgId: string;
  orgName: string;
  orgExists: boolean;
  patientMonths?: number | null;
  unitPrice?: number | null;
  net?: number | null;
  vat?: number | null;
  /** With VAT. */
  total?: number;
  /** The invoiced amount, with VAT. */
  amount?: number;
  currency: string;
  month?: string;
  invoiceNo: string | null;
  invoicedAt: string | null;
  paidAt?: string | null;
  note: string | null;
}

export interface BillingMonth {
  month: string;
  estimated: boolean;
  rows: BillingRow[];
}

export interface EndingContract {
  orgId: string;
  orgName: string;
  endsOn: string;
}

/** Sums per currency; amounts in different currencies are never added together. */
export function totalsByCurrency(rows: readonly BillingRow[]): [string, number][] {
  const totals = rows.reduce<Record<string, number>>(
    (sum, row) => ({ ...sum, [row.currency]: (sum[row.currency] ?? 0) + (row.total ?? row.amount ?? 0) }),
    {},
  );
  return Object.entries(totals);
}
