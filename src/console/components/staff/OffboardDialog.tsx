import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useFamilySeats } from "../../hooks/orgQueries";
import { showFlash } from "../../hooks/flash";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { goTo } from "../../routes/location";
import { PATHS } from "../../routes/paths";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchOffboardImpact, offboardMember } from "../../services/staff";
import type { OffboardImpact, StaffMember } from "../../types/org";
import { Button } from "../ui/Button";
import { ConfirmByName } from "../ui/ConfirmByName";
import { Dialog } from "../ui/Dialog";
import { LoadError, SkeletonRows } from "../ui/states";
import { FAMILY_TITLE_ID } from "./FamilySeats";

/** Ends a person's access. The confirmation appears only once the effects have been counted. */
export function OffboardDialog({ member, name, onClose }: { member: StaffMember; name: string; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const impact = useQuery<OffboardImpact, OrgError>({
    queryKey: [...keys.org(orgId), "impact", member.memberId],
    queryFn: () => orThrow(fetchOffboardImpact(orgId, member, new Date().toISOString())),
    gcTime: 0,
    staleTime: 0,
  });
  const kept = (useFamilySeats(orgId).data ?? []).filter((seat) => seat.memberId === member.memberId).length;
  const { run, isPending, error } = useOrgAction();
  const title = t("offboard.title", { name });
  const confirm = async () => {
    const result = await run(() => offboardMember(member.memberId), [keys.org(orgId)]);
    if (!result.ok) return;
    const { familySeats } = result.data;
    if (familySeats > 0) {
      /* Stay here: the page lists what is left and lets it be removed. */
      showFlash(t("offboard.doneWithSeats", { name, count: familySeats }));
      onClose();
      window.requestAnimationFrame(() => document.getElementById(FAMILY_TITLE_ID)?.focus());
      return;
    }
    showFlash(t("offboard.done", { name }));
    goTo(PATHS.staff);
  };
  if (!impact.data) {
    return (
      <Dialog title={title} onClose={onClose}>
        {impact.error ? <LoadError error={impact.error} onRetry={() => void impact.refetch()} /> : <SkeletonRows rows={3} />}
        <div className="pc-dialog__actions">
          <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
        </div>
      </Dialog>
    );
  }
  const { groups, futureShifts, openVisits, pendingInvites } = impact.data;
  return (
    <ConfirmByName title={title} name={name} confirmLabel={t("offboard.confirm")} isPending={isPending} error={error} onConfirm={() => void confirm()} onClose={onClose}>
      <ul className="pc-effects pc-num">
        <li>{t("offboard.access")}</li>
        <li>{t("offboard.groups", { count: groups })}</li>
        <li>{t("offboard.shifts", { count: futureShifts })}</li>
        <li>{t("offboard.visits", { count: openVisits })}</li>
        {pendingInvites ? <li>{t("offboard.invites", { count: pendingInvites })}</li> : null}
        {kept > 0 ? <li>{t("offboard.familySeats", { count: kept })}</li> : null}
      </ul>
      <p className="pc-caption">{t("offboard.personal")}</p>
      <p className="pc-caption">{t("confirm.final")}</p>
    </ConfirmByName>
  );
}
