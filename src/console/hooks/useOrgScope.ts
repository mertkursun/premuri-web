import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth/authContext";
import { useOrg } from "../auth/orgContext";
import { createFormatter, type Formatter } from "../lib/format";
import { isConsoleRole, type ConsoleRole } from "../types/org";

export interface OrgScope { orgId: string; role: ConsoleRole; timeZone: string; userId: string | null; format: Formatter }

/** The chosen organization for pages behind `RequireOrgRole`; those pages never render without one. */
export function useOrgScope(): OrgScope {
  const { selected } = useOrg();
  const { userId } = useAuth();
  const { i18n } = useTranslation("console");
  const locale = i18n.language;
  const timeZone = selected?.timezone ?? "UTC";
  const format = useMemo(() => createFormatter(locale, timeZone), [locale, timeZone]);
  if (!selected || !isConsoleRole(selected.role)) throw new Error("useOrgScope outside of RequireOrgRole");
  return { orgId: selected.orgId, role: selected.role, timeZone, userId, format };
}
