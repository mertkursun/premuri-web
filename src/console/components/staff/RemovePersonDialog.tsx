import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { removeGroupPerson } from "../../services/staffStep";
import type { RecentJoin } from "../../types/step";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";

export interface PersonRemoval { join: RecentJoin; person: string; patient: string }
interface RemovePersonDialogProps extends PersonRemoval { memberId: string; onClose: () => void; onRemoved: () => void }

/** Takes someone out of a patient group, opened from the list of recent joins of `memberId`. */
export function RemovePersonDialog({ join, person, patient, memberId, onClose, onRemoved }: RemovePersonDialogProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const client = useQueryClient();
  const { run, isPending, error } = useOrgAction();
  const confirm = async () => {
    const result = await run(() => removeGroupPerson(join.seatId), [keys.recentJoins(orgId, memberId), keys.familySeats(orgId), keys.groupDetail(orgId, join.groupId), keys.candidates(orgId, join.groupId)]);
    if (result.ok) return onRemoved();
    /* The person may have left meanwhile: the list behind the message must not stay old. */
    void client.invalidateQueries({ queryKey: keys.recentJoins(orgId, memberId) });
  };
  return (
    <Dialog title={t("step.joins.removeTitle", { person, patient })} onClose={onClose} isLocked={isPending}>
      <p>{t("step.joins.removeBody", { person, patient })}</p>
      <p>{t("step.joins.removeEffects")}</p>
      {error ? <OrgErrorNotice error={error} /> : null}
      <div className="pc-dialog__actions">
        <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
        <Button variant="danger" isLoading={isPending} onClick={() => void confirm()}>{t("step.joins.remove")}</Button>
      </div>
    </Dialog>
  );
}
