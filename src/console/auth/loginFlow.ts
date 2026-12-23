import { isConsoleMembership, isConsoleRole, type OrgMembership } from "../types/org";

/**
 * Pure decisions of the login flow (DESIGN-CONSOLE §8.1 flow chart). The components only carry them out.
 */

/** Before MFA (aal1): stop the account here when its own rows already show it can never open the console. */
export type PreMfaVerdict = "continue" | "no_console_role" | "access_revoked";

export function classifyBeforeMfa(memberships: readonly OrgMembership[]): PreMfaVerdict {
  /* With aal1, RLS may hide console rows entirely; an empty list therefore means "do not know yet", never "no access". */
  if (memberships.length === 0 || memberships.some(isConsoleMembership)) return "continue";
  const hadConsoleRole = memberships.some((m) => isConsoleRole(m.role));
  return hadConsoleRole ? "access_revoked" : "no_console_role";
}

/** After MFA (aal2): which organization to open, or why none. */
export type OrgVerdict =
  | { kind: "none" }
  | { kind: "revoked" }
  | { kind: "no_console_role" }
  | { kind: "pick"; orgs: OrgMembership[] }
  | { kind: "open"; membership: OrgMembership };

export function decideOrg(memberships: readonly OrgMembership[], preferredOrgId: string | null): OrgVerdict {
  const usable = memberships.filter(isConsoleMembership);
  if (usable.length === 0) {
    const verdict = classifyBeforeMfa(memberships);
    if (verdict === "access_revoked") return { kind: "revoked" };
    if (verdict === "no_console_role") return { kind: "no_console_role" };
    return { kind: "none" };
  }
  if (usable.length === 1) return { kind: "open", membership: usable[0] };
  const preferred = preferredOrgId ? usable.find((m) => m.orgId === preferredOrgId) : undefined;
  return preferred ? { kind: "open", membership: preferred } : { kind: "pick", orgs: orderOrgs(usable, null) };
}

/** Last used first, then by name in the interface language. */
export function orderOrgs(orgs: readonly OrgMembership[], lastUsedOrgId: string | null, locale = "tr"): OrgMembership[] {
  return [...orgs].sort((a, b) => {
    if (a.orgId === lastUsedOrgId) return -1;
    if (b.orgId === lastUsedOrgId) return 1;
    return a.orgName.localeCompare(b.orgName, locale);
  });
}

/** The pledge is asked once per membership, on the first console entry into that organization. */
export const needsConfidentialityAck = (m: OrgMembership): boolean => m.confidentialityAckAt === null;
