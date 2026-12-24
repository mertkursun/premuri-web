import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFamilySeats } from "../../hooks/orgQueries";
import { useOrgScope } from "../../hooks/useOrgScope";
import { canRemoveFamilySeat } from "../../lib/staffModel";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import type { FamilySeat, StaffMember } from "../../types/org";
import { Button } from "../ui/Button";
import { LoadError } from "../ui/states";
import { RemoveSeatDialog } from "./RemoveSeatDialog";

export const FAMILY_TITLE_ID = "family-seats-title";

/** Family access a member had before the employment. Shown only when there is some, or when it could not be read. */
export function FamilySeats({ member, name }: { member: StaffMember; name: string }) {
  const { t } = useTranslation("console");
  const { orgId, role, format } = useOrgScope();
  const seats = useFamilySeats(orgId);
  const [removing, setRemoving] = useState<FamilySeat | null>(null);
  const own = (seats.data ?? []).filter((seat) => seat.memberId === member.memberId);
  const isUnread = !seats.data && seats.error;
  if (own.length === 0 && !isUnread && !removing) return null;
  const canRemove = canRemoveFamilySeat(role, member);
  const patientOf = (seat: FamilySeat) => seat.patientName ?? t("staffDetail.group");
  return (
    <section className="pc-card pc-block pc-col-12" aria-labelledby={FAMILY_TITLE_ID}>
      <h2 className="pc-subtitle" id={FAMILY_TITLE_ID} tabIndex={-1}>{t("familySeats.title")}</h2>
      {isUnread ? <LoadError error={isUnread} onRetry={() => void seats.refetch()} /> : <p>{t(member.status === "active" ? "familySeats.body" : "familySeats.bodyLeft", { name })}</p>}
      <ul className="pc-lines">
        {own.map((seat) => (
          <li key={seat.seatId}>
            <ConsoleLink className="pc-row-link" to={`${PATHS.patients}/${seat.groupId}`}>{patientOf(seat)}</ConsoleLink>
            <span>{t(`groupRole.${seat.role}`)}</span>
            <span className="pc-num pc-lines__grow">{t("familySeats.since", { date: format.date(seat.joinedAt) })}</span>
            {seat.isConsentSubject ? <span className="pc-caption">{t("familySeats.consentFirst")}</span> : null}
            {canRemove && !seat.isConsentSubject ? <Button variant="ghost" size="sm" aria-label={t("familySeats.removeLabel", { patient: patientOf(seat) })} onClick={() => setRemoving(seat)}>{t("familySeats.remove")}</Button> : null}
          </li>
        ))}
      </ul>
      {own.length > 0 && !canRemove ? <p className="pc-caption">{t("familySeats.ownerOnly")}</p> : null}
      {removing ? <RemoveSeatDialog seat={removing} name={name} patient={patientOf(removing)} isActive={member.status === "active"} onClose={() => setRemoving(null)} /> : null}
    </section>
  );
}
