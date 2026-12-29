import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Facts } from "../../components/Facts";
import { QueryBody } from "../../components/QueryBody";
import { SelectField } from "../../../console/components/ui/SelectField";
import { today } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import { CHANNELS, type DeletePreview, isStorePaid, type UserCard } from "./model";

export interface DeleteInput {
  channel: string;
  requestedOn: string;
  /** True skips the 72 hours. */
  isNow: boolean;
}

interface DeleteDialogProps {
  call: AdminCall;
  card: UserCard;
  email: string;
  isBusy: boolean;
  onConfirm: (input: DeleteInput, reason: string) => void;
  onClose: () => void;
}

/** Counts, blockers and warnings first; the action stays off until the preview says nothing blocks it. */
export function DeleteDialog({ call, card, email, isBusy, onConfirm, onClose }: DeleteDialogProps) {
  const { t } = useTranslation();
  const preview = useAdminQuery<DeletePreview>(call, "pending.delete_preview", { userId: card.userId });
  const [timing, setTiming] = useState("wait");
  const [channel, setChannel] = useState("email");
  const [requestedOn, setRequestedOn] = useState(today());
  const isAllowed = preview.data?.blockers.length === 0 && requestedOn !== "";

  return (
    <ConfirmDialog title={t("danger.delete.title")} description={t(`danger.delete.body.${timing}`)} phrase={email}
      confirmLabel={t("danger.delete.button")} isBusy={isBusy} isValid={isAllowed} onClose={onClose}
      onConfirm={(reason) => onConfirm({ channel, requestedOn, isNow: timing === "now" }, reason)}>
      <QueryBody query={preview}>
        {(data) => (
          <>
            <Facts items={[
              [t("danger.delete.deleted"), data.groupsDeleted],
              [t("danger.delete.transferred"), data.groupsTransferred],
              [t("danger.delete.left"), data.groupsLeft],
            ]} />
            {data.blockers.map((code) => (
              <Notice key={code} tone="error">{`${t("danger.delete.blocked")} ${t(`error.code.${code}`)}`}</Notice>
            ))}
            {data.warnings.map((code) => <Notice key={code} tone="info">{t(`danger.delete.warning.${code}`)}</Notice>)}
            {data.hasApple ? <Notice tone="info">{t("danger.delete.appleWarning")}</Notice> : null}
          </>
        )}
      </QueryBody>
      {isStorePaid(card) ? <Notice tone="error">{t("danger.delete.storeWarning")}</Notice> : null}
      <SelectField id="delete-timing" label={t("danger.delete.when")} value={timing} onChange={setTiming}
        options={["wait", "now"].map((value) => ({ value, label: t(`danger.delete.timing.${value}`) }))} />
      <SelectField id="delete-channel" label={t("danger.delete.channel")} value={channel} onChange={setChannel}
        options={CHANNELS.map((value) => ({ value, label: t(`danger.delete.channels.${value}`) }))} />
      <TextField id="delete-date" type="date" label={t("danger.delete.date")} value={requestedOn}
        onChange={(event) => setRequestedOn(event.target.value)} />
    </ConfirmDialog>
  );
}
