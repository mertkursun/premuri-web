import type { ReactNode } from "react";
import { PATHS, withQuery } from "../routes/paths";
import { useConsoleLocation } from "../routes/location";
import { Redirect } from "../routes/Redirect";
import { isConsoleMembership, isConsoleRole, type ConsoleRole } from "../types/org";
import { needsConfidentialityAck } from "./loginFlow";
import { useOrg } from "./orgContext";

interface RequireOrgRoleProps {
  /** Roles that may see the children. */
  roles: readonly ConsoleRole[];
  children: ReactNode;
  /** Shown while memberships load. */
  fallback?: ReactNode;
  /** Shown when the organization is chosen but its role is not in `roles` (DESIGN-CONSOLE §8.0 "Yetki"). */
  forbidden: ReactNode;
  /** Shown when memberships could not be read. */
  failed?: ReactNode;
}

/**
 * Opens its children only inside a chosen organization, for a console role listed in `roles`. Without a chosen (or still
 * valid) organization it sends the user to the organization step; before the first entry, to the confidentiality pledge.
 * RLS (`org_role()`) decides on the server; the menu and this guard only hide what the server would refuse.
 */
export function RequireOrgRole({ roles, children, fallback = null, forbidden, failed = null }: RequireOrgRoleProps) {
  const { status, selected } = useOrg();
  const { href } = useConsoleLocation();
  if (status === "idle" || status === "loading") return fallback;
  if (status === "error") return failed;
  if (!selected || !isConsoleMembership(selected)) return <Redirect to={withQuery(PATHS.org, { next: href })} />;
  if (needsConfidentialityAck(selected)) return <Redirect to={withQuery(PATHS.confidentiality, { next: href })} />;
  if (!isConsoleRole(selected.role) || !roles.includes(selected.role)) return forbidden;
  return children;
}
