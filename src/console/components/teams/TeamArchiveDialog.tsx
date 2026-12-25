import { useTranslation } from "react-i18next";
import { useOrgAction } from "../../hooks/useOrgAction";
import type { OrgResult } from "../../services/orgSession";
import type { OrgTeam } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";

/** Names the team and what archiving changes: assignments already made stay, the open emergency lines of the team close. */
export function TeamArchiveDialog({ team, onArchive, onClose }: { team: OrgTeam; onArchive: () => Promise<OrgResult<unknown>>; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { run, isPending, error } = useOrgAction();
  const submit = async () => {
    if (isPending) return;
    const result = await run(onArchive);
    if (result.ok) onClose();
  };
  return (
    <Dialog title={t("teams.archiveTitle", { name: team.name })} onClose={onClose} isLocked={isPending}>
      <p>{t("teams.archiveBody")}</p>
      <p>{t("teams.archiveLines")}</p>
      {error ? <OrgErrorNotice error={error} /> : null}
      <div className="pc-dialog__actions">
        <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
        <Button variant="danger" isLoading={isPending} onClick={() => void submit()}>{t("teams.archiveConfirm")}</Button>
      </div>
    </Dialog>
  );
}
