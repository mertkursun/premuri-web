import { useState } from "react";
import { useTranslation } from "react-i18next";
import { TextField } from "../../../console/components/ui/TextField";
import { ConfirmDialog } from "../../components/ConfirmDialog";

interface EmailDialogProps {
  email: string;
  isBusy: boolean;
  onConfirm: (newEmail: string, reason: string) => void;
  onClose: () => void;
}

export function EmailDialog({ email, isBusy, onConfirm, onClose }: EmailDialogProps) {
  const { t } = useTranslation();
  const [newEmail, setNewEmail] = useState("");
  const next = newEmail.trim().toLowerCase();
  return (
    <ConfirmDialog title={t("danger.email.title")} description={t("danger.email.body")} phrase={email}
      confirmLabel={t("danger.email.button")} isBusy={isBusy} onClose={onClose}
      isValid={/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next) && next !== email}
      onConfirm={(reason) => onConfirm(next, reason)}>
      <TextField id="new-email" type="email" label={t("danger.email.newEmail")} value={newEmail} autoComplete="off"
        onChange={(event) => setNewEmail(event.target.value)} />
    </ConfirmDialog>
  );
}
