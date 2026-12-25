import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFamilySeats } from "../../hooks/orgQueries";
import { showFlash } from "../../hooks/flash";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { canRemoveFamilySeat } from "../../lib/staffModel";
import { goTo } from "../../routes/location";
import { PATHS } from "../../routes/paths";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { removeFamilySeat } from "../../services/familySeats";
import { fetchOffboardImpact, offboardMember, type KeptSeat } from "../../services/staff";
import type { OffboardImpact, StaffMember } from "../../types/org";
import { Button } from "../ui/Button";
import { ConfirmByName } from "../ui/ConfirmByName";
import { Dialog } from "../ui/Dialog";
import { LoadError, LoadingState } from "../ui/states";
import { FAMILY_TITLE_ID } from "./FamilySeats";

/** One after the other, so a failure names its group; returns the seats that are still there. */
async function removeSeats(seats: readonly KeptSeat[]): Promise<KeptSeat[]> {
  const left: KeptSeat[] = [];
  for (const seat of seats) {
    const result = await removeFamilySeat(seat.seatId);
    if (!result.ok) left.push(seat);
  }
  return left;
}

/** Ends a person's access. The confirmation appears only once the effects have been counted. */
export function OffboardDialog({ member, name, onClose }: { member: StaffMember; name: string; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const client = useQueryClient();
  const impact = useQuery<OffboardImpact, OrgError>({
    queryKey: [...keys.org(orgId), "impact", member.memberId],
    queryFn: () => orThrow(fetchOffboardImpact(orgId, member, new Date().toISOString())),
    gcTime: 0,
    staleTime: 0,
  });
  const seats = (useFamilySeats(orgId).data ?? []).filter((seat) => seat.memberId === member.memberId);
  /* The approval of a consent giver carries the organization's access: the server refuses to remove that seat. */
  const removable = canRemoveFamilySeat(role, member) ? seats.filter((seat) => !seat.isConsentSubject) : [];
  const fixed = seats.length - removable.length;
  const [shouldRemoveSeats, setShouldRemoveSeats] = useState(true);
  const [isRemoving, setIsRemoving] = useState(false);
  const { run, isPending, error } = useOrgAction();
  const title = t("offboard.title", { name });
  const patientOf = (seat: { patientName: string | null }) => seat.patientName ?? t("staffDetail.group");
  const stayForSeats = (message: string) => {
    /* Stay here: the page lists what is left and lets it be removed. */
    showFlash(message);
    onClose();
    window.requestAnimationFrame(() => document.getElementById(FAMILY_TITLE_ID)?.focus());
  };
  const confirm = async () => {
    const result = await run(() => offboardMember(member.memberId), [keys.org(orgId)]);
    if (!result.ok) return;
    const kept = result.data.familySeats;
    if (kept.length === 0) {
      showFlash(t("offboard.done", { name }));
      return goTo(PATHS.staff);
    }
    if (!shouldRemoveSeats || removable.length === 0) return stayForSeats(t("offboard.doneWithSeats", { name, count: kept.length }));
    /* Only what the dialog listed and the person confirmed; a seat that appeared meanwhile stays for the page. */
    const chosen = kept.filter((seat) => removable.some((listed) => listed.seatId === seat.seatId));
    setIsRemoving(true);
    const failed = await removeSeats(chosen);
    setIsRemoving(false);
    void client.invalidateQueries({ queryKey: keys.org(orgId) });
    const left = kept.length - (chosen.length - failed.length);
    if (left === 0) {
      showFlash(t("offboard.doneSeatsRemoved", { name, count: chosen.length }));
      return goTo(PATHS.staff);
    }
    stayForSeats(failed.length > 0 ? t("offboard.seatsFailed", { name, groups: failed.map(patientOf).join(", ") }) : t("offboard.doneWithSeats", { name, count: left }));
  };
  if (!impact.data) {
    return (
      <Dialog title={title} onClose={onClose}>
        {impact.error ? <LoadError error={impact.error} onRetry={() => void impact.refetch()} /> : <LoadingState />}
        <div className="pc-dialog__actions">
          <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
        </div>
      </Dialog>
    );
  }
  const { groups, futureShifts, openVisits, pendingInvites } = impact.data;
  const isBusy = isPending || isRemoving;
  return (
    <ConfirmByName title={title} name={name} confirmLabel={t("offboard.confirm")} isPending={isBusy} error={error} onConfirm={() => void confirm()} onClose={onClose}>
      <ul className="pc-effects pc-num">
        <li>{t("offboard.access")}</li>
        <li>{t("offboard.groups", { count: groups })}</li>
        <li>{t("offboard.shifts", { count: futureShifts })}</li>
        <li>{t("offboard.visits", { count: openVisits })}</li>
        {pendingInvites ? <li>{t("offboard.invites", { count: pendingInvites })}</li> : null}
        {fixed > 0 ? <li>{t("offboard.familySeats", { count: fixed })}</li> : null}
      </ul>
      {removable.length > 0 ? (
        <fieldset className="pc-fieldset" disabled={isBusy}>
          <legend>{t("familySeats.title")}</legend>
          <div className="pc-check">
            <input id="offboard-seats" type="checkbox" checked={shouldRemoveSeats} onChange={(event) => setShouldRemoveSeats(event.target.checked)} aria-describedby="offboard-seats-hint" />
            <label htmlFor="offboard-seats">{t("offboard.removeSeats", { count: removable.length })}</label>
          </div>
          <ul className="pc-effects">
            {removable.map((seat) => <li key={seat.seatId}>{patientOf(seat)} · {t(`groupRole.${seat.role}`)}</li>)}
          </ul>
          <p className="pc-caption" id="offboard-seats-hint">{t(shouldRemoveSeats ? "offboard.removeSeatsHint" : "offboard.keepSeatsHint")}</p>
        </fieldset>
      ) : null}
      <p className="pc-caption">{t("offboard.personal")}</p>
      <p className="pc-caption">{t("confirm.final")}</p>
    </ConfirmByName>
  );
}
