import type { BillingMonth, EndingContract } from "../billing/model";
import type { Lead } from "../leads/model";

/** Everything the first screen shows, in one read (`admin_overview`). Demo organisations are left out. */
export interface Overview {
  newLeads: number;
  endingContracts: number;
  unpaidInvoices: number;
  unpaidTotals: { currency: string; total: number }[];
  orgs: { open: number; trial: number; people: number };
  users: { total: number; recent: number };
  members: { plus: number; pro: number; trial: number };
  /** The running month, as `billing.month` answers it. */
  billing: BillingMonth;
  ending: EndingContract[];
  leads: Pick<Lead, "id" | "orgName" | "contactName" | "createdAt" | "status">[];
}
