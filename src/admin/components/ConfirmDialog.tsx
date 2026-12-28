import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../console/components/ui/Button";
import { Dialog } from "../../console/components/ui/Dialog";
import { TextField } from "../../console/components/ui/TextField";

const REASON_MAX = 500;

interface ConfirmDialogProps {
  title: string;
  description: string;
  /** Must be typed exactly before the action is offered. */
  phrase: string;
  confirmLabel: string;
  isBusy?: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

/** Typed confirmation plus a reason, for actions that change something (PRD §7). */
export function ConfirmDialog({ title, description, phrase, confirmLabel, isBusy = false, onConfirm, onClose }: ConfirmDialogProps) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState("");
  const [reason, setReason] = useState("");
  const isReady = typed === phrase && reason.trim() !== "";
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isReady && !isBusy) onConfirm(reason.trim());
  };
  return (
    <Dialog title={title} onClose={onClose} isLocked={isBusy}>
      <form className="pc-form" onSubmit={submit}>
        <p>{description}</p>
        <TextField id="confirm-reason" label={t("confirm.reason")} hint={t("confirm.reasonHint")} value={reason} maxLength={REASON_MAX} onChange={(event) => setReason(event.target.value)} />
        <TextField id="confirm-phrase" label={t("confirm.phrase", { phrase })} value={typed} autoComplete="off" spellCheck={false} onChange={(event) => setTyped(event.target.value)} />
        <div className="pc-dialog__actions">
          <Button variant="ghost" onClick={onClose} disabled={isBusy}>{t("common.cancel")}</Button>
          <Button type="submit" variant="danger" disabled={!isReady} isLoading={isBusy}>{confirmLabel}</Button>
        </div>
      </form>
    </Dialog>
  );
}
