export interface AuditEntry {
  id: number;
  at: string;
  adminEmail: string;
  action: string;
  phase: "intent" | "ok" | "failed" | "read";
  targetType: string | null;
  targetId: string | null;
  reason: string | null;
}

export interface AuditPageData {
  entries: AuditEntry[];
  nextBeforeId: number | null;
}

export interface AuditChain {
  ok: boolean;
  checked: number;
  brokenId: number | null;
}

export interface AuditFilters {
  action: string;
  from: string;
  to: string;
}

/** The server's actions; each has a Turkish name under `audit.name`. */
export const AUDIT_ACTIONS = [
  "session.me", "audit.list", "audit.verify", "overview.get", "orgs.list", "orgs.get", "orgs.plans", "orgs.create",
  "orgs.add_contract", "orgs.set_type", "orgs.set_facility_mode", "orgs.appoint_owner",
  "orgs.invite_owner", "orgs.cancel_owner_invite", "orgs.delete_preview", "orgs.delete", "leads.list", "leads.save",
  "billing.month", "billing.unpaid", "billing.contracts", "billing.save_invoice",
] as const;

export const auditNameKey = (action: string): string => `audit.name.${action.replace(/\./g, "_")}`;

/** Times are shown in Turkey time, the zone the date filters use. */
export const stamp = (iso: string): string =>
  new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "medium", timeZone: "Europe/Istanbul" }).format(new Date(iso));
