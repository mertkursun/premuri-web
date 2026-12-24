import { Mail } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Formatter } from "../../lib/format";
import type { PendingInvite } from "../../types/org";
import { Button } from "../ui/Button";
import { DataTable, type Column } from "../ui/DataTable";
import { EmptyState } from "../ui/states";
import { Tag } from "../ui/Tag";
import { CancelInviteDialog } from "./CancelInviteDialog";

/** Invites that were not accepted yet. An expired one can no longer be used, so there is nothing to withdraw. */
export function PendingInvites({ invites, format, now }: { invites: readonly PendingInvite[]; format: Formatter; now: Date }) {
  const { t } = useTranslation("console");
  const [target, setTarget] = useState<PendingInvite | null>(null);
  const columns: Column<PendingInvite>[] = [
    { id: "email", header: t("staff.col.email"), isRowHeader: true, render: (invite) => <span className="pc-cell-clip" title={invite.email}>{invite.email}</span> },
    { id: "role", header: t("staff.col.role"), render: (invite) => t(`roles.${invite.role}`) },
    {
      id: "expires",
      header: t("staff.col.expires"),
      render: (invite) => {
        const days = format.daysLeft(invite.expiresAt, now);
        return days > 0 ? <span className="pc-num">{t("staff.daysLeft", { count: days })}</span> : <Tag tone="warning">{t("staff.expired")}</Tag>;
      },
    },
    {
      id: "cancel",
      header: t("staff.col.action"),
      render: (invite) =>
        Date.parse(invite.expiresAt) > now.getTime() ? (
          <Button variant="ghost" size="sm" aria-label={t("cancelInvite.of", { email: invite.email })} onClick={() => setTarget(invite)}>{t("cancelInvite.open")}</Button>
        ) : null,
    },
  ];
  return (
    <>
      {invites.length === 0 ? (
        <EmptyState icon={Mail} title={t("staff.noInvites")} body={t("staff.noInvitesBody")} />
      ) : (
        <>
          <DataTable caption={t("staff.captionInvites")} columns={columns} rows={invites} rowKey={(invite) => invite.id} />
          <p className="pc-panel__foot">{t("staff.inviteNote")}</p>
        </>
      )}
      {target ? <CancelInviteDialog invite={target} onClose={() => setTarget(null)} /> : null}
    </>
  );
}
