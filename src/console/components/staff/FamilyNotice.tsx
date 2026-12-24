import { useTranslation } from "react-i18next";
import type { useFamilySeats } from "../../hooks/orgQueries";
import type { StaffMember } from "../../types/org";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";

/** Above the staff list: how many of these people also have family access. The patients stand in each person's row. */
export function FamilyNotice({ members, seats }: { members: readonly StaffMember[]; seats: ReturnType<typeof useFamilySeats> }) {
  const { t } = useTranslation("console");
  if (!seats.data) {
    if (!seats.error) return null;
    return <Notice tone="info" action={<Button variant="outline" size="sm" onClick={() => void seats.refetch()}>{t("common.retry")}</Button>}>{t("familySeats.unread")}</Notice>;
  }
  const holders = new Set(seats.data.map((seat) => seat.memberId));
  const count = members.filter((member) => holders.has(member.memberId)).length;
  return count > 0 ? <Notice tone="info">{t("familySeats.notice", { count })}</Notice> : null;
}
