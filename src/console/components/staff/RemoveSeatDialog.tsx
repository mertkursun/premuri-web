import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { removeFamilySeat } from "../../services/familySeats";
import type { FamilySeat } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";

interface RemoveSeatDialogProps { seat: FamilySeat; name: string; patient: string; isActive: boolean; onClose: () => void }

/** Names the person, the patient and what follows; this may be a real relative, so nothing is preselected or automatic. */
export function RemoveSeatDialog({ seat, name, patient, isActive, onClose }: RemoveSeatDialogProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const client = useQueryClient();
  const { run, isPending, error } = useOrgAction();
  const confirm = async () => {
    const result = await run(() => removeFamilySeat(seat.seatId), [keys.familySeats(orgId), keys.groupDetail(orgId, seat.groupId), keys.candidates(orgId, seat.groupId)]);
    if (!result.ok) {
      /* The seat or its consent changed meanwhile: the list behind the message must not stay old. */
      void client.invalidateQueries({ queryKey: keys.familySeats(orgId) });
      return;
    }
    showFlash(t("familySeats.removed", { name, patient }));
    onClose();
  };
  return (
    <Dialog title={t("familySeats.removeTitle", { name, patient })} onClose={onClose} isLocked={isPending}>
      <p>{t("familySeats.removeBody", { name, patient })}</p>
      <p className="pc-caption">{t(isActive ? "familySeats.removeActive" : "familySeats.removeLeft")}</p>
      {error ? <OrgErrorNotice error={error} /> : null}
      <div className="pc-dialog__actions">
        <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
        <Button variant="danger" isLoading={isPending} onClick={() => void confirm()}>{t("familySeats.removeConfirm")}</Button>
      </div>
    </Dialog>
  );
}
