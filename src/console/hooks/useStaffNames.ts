import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { memberCode } from "../lib/staffModel";
import type { StaffMember } from "../types/org";
import { useStaff } from "./orgQueries";
import { useOrgScope } from "./useOrgScope";

/** Names of colleagues. A person the server gives no name for is shown with a short code, never as an empty cell. */
export function useStaffNames() {
  const { t } = useTranslation("console");
  const { orgId, userId: self } = useOrgScope();
  const { data } = useStaff(orgId);
  const label = useCallback((member: Pick<StaffMember, "name" | "email" | "memberId">): string => member.name ?? member.email ?? t("staff.unnamed", { code: memberCode(member.memberId) }), [t]);
  const byUser = useCallback(
    (userId: string | null, onRecord: string | null = null): string => {
      if (userId !== null && userId === self) return t("common.you");
      const member = data?.find((item) => item.userId === userId);
      return member ? label(member) : (onRecord ?? t("common.colleague"));
    },
    [data, label, self, t],
  );
  const byMember = useCallback(
    (memberId: string): string => {
      const member = data?.find((item) => item.memberId === memberId);
      return member ? label(member) : t("staff.unnamed", { code: memberCode(memberId) });
    },
    [data, label, t],
  );
  return { label, byUser, byMember };
}
