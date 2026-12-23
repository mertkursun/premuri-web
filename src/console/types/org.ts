/**
 * Narrow hand-written types for the console (ENTERPRISE-PRD §6.1).
 * Temporary until `scripts/gen-console-types.sh` can run against the live schema; then the row shapes
 * below are checked against `types/database.ts` and the parsers in services/ keep validating at the boundary.
 */

export const ORG_ROLES = ["owner", "manager", "coordinator", "caregiver"] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

/** Roles that may open the console (caregivers use the mobile app). */
export const CONSOLE_ROLES = ["owner", "manager", "coordinator"] as const;
export type ConsoleRole = (typeof CONSOLE_ROLES)[number];

export type OrgMemberStatus = "active" | "offboarded";
export type OrgStatus = "active" | "grace" | "terminated";

/** One of the signed-in user's own `org_members` rows with the organization it points at. */
export interface OrgMembership {
  memberId: string;
  orgId: string;
  orgName: string;
  orgStatus: OrgStatus;
  timezone: string;
  role: OrgRole;
  status: OrgMemberStatus;
  confidentialityAckAt: string | null;
}

export const isConsoleRole = (role: OrgRole): role is ConsoleRole => (CONSOLE_ROLES as readonly string[]).includes(role);

/** A membership that may use the console right now. */
export const isConsoleMembership = (m: OrgMembership): boolean =>
  m.status === "active" && m.orgStatus !== "terminated" && isConsoleRole(m.role);
