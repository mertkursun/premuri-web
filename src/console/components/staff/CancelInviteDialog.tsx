import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { cancelInvite } from "../../services/staff";
import type { PendingInvite } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";

/** Confirms the withdrawal. When the invite was used or withdrawn meanwhile, the list is refreshed and only closing is left. */
export function CancelInviteDialog({ invite, onClose }: { invite: PendingInvite; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const client = useQueryClient();
  const { run, isPending, error } = useOrgAction();
  const isGone = error?.code === "ORG_INVITE_NOT_PENDING";
  const confirm = async () => {
    const result = await run(() => cancelInvite(invite.id), [keys.invites(orgId)]);
    if (result.ok) {
      showFlash(t("cancelInvite.done", { email: invite.email }));
      onClose();
    } else if (result.error.code === "ORG_INVITE_NOT_PENDING") {
      void client.invalidateQueries({ queryKey: keys.invites(orgId) });
      void client.invalidateQueries({ queryKey: keys.staff(orgId) });
    }
  };
  return (
    <Dialog title={t("cancelInvite.title")} onClose={onClose} isLocked={isPending}>
      <p>{t("cancelInvite.body", { email: invite.email })}</p>
      {error ? <OrgErrorNotice error={error} /> : null}
      <div className="pc-dialog__actions">
        <Button variant="ghost" disabled={isPending} onClick={onClose}>{t(isGone ? "common.close" : "cancelInvite.keep")}</Button>
        {isGone ? null : <Button variant="danger" isLoading={isPending} onClick={() => void confirm()}>{t("cancelInvite.open")}</Button>}
      </div>
    </Dialog>
  );
}
