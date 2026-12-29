import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { Section } from "../../components/Facts";
import { errorKey } from "../../errors";
import type { AdminCall } from "../../services/call";
import { useAdminAction } from "../../services/useAdmin";
import { PendingList } from "../pending/PendingList";
import { DeleteDialog } from "./DeleteDialog";
import { EmailDialog } from "./EmailDialog";
import type { UserCard } from "./model";

/** Deletion and e-mail change are planned here and wait; nothing happens at once. */
export function DangerZone({ call, card }: { call: AdminCall; card: UserCard }) {
  const { t } = useTranslation();
  const action = useAdminAction(call);
  const [open, setOpen] = useState<"email" | "delete" | null>(null);
  const email = card.account?.email?.toLowerCase() ?? "";
  const hasPassword = card.account?.providers.includes("email") === true;

  const schedule = (name: string, input: Record<string, unknown>, reason: string) =>
    action.mutate(
      { action: name, input: { userId: card.userId, confirmEmail: email, ...input }, reason },
      { onSettled: () => setOpen(null) },
    );
  const show = (next: "email" | "delete") => {
    action.reset();
    setOpen(next);
  };

  return (
    <Section title={t("danger.title")}>
      {action.error ? <Notice tone="error">{t(errorKey(action.error))}</Notice> : null}
      {!hasPassword ? <p className="pc-caption">{t("danger.email.socialOnly")}</p> : null}
      <div className="pc-actions">
        <Button variant="outline" size="sm" disabled={!hasPassword || !email} onClick={() => show("email")}>
          {t("danger.email.button")}
        </Button>
        <Button variant="danger" size="sm" disabled={!email} onClick={() => show("delete")}>{t("danger.delete.button")}</Button>
      </div>
      <h3 className="pc-subtitle">{t("danger.waiting")}</h3>
      <PendingList call={call} userId={card.userId} />
      {open === "email" ? (
        <EmailDialog email={email} isBusy={action.isPending} onClose={() => setOpen(null)}
          onConfirm={(newEmail, reason) => schedule("pending.schedule_email", { newEmail }, reason)} />
      ) : null}
      {open === "delete" ? (
        <DeleteDialog call={call} card={card} email={email} isBusy={action.isPending} onClose={() => setOpen(null)}
          onConfirm={(input, reason) => schedule("pending.schedule_delete", input, reason)} />
      ) : null}
    </Section>
  );
}
