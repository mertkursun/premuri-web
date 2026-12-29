import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../console/components/ui/Button";
import { Dialog } from "../../console/components/ui/Dialog";
import { TextField } from "../../console/components/ui/TextField";

const REASON_MAX = 500;

interface ConfirmDialogProps {
  title: string;
  description: string;
  /** Must be typed exactly before the action is offered. Left out where a reason is enough. */
  phrase?: string;
  /** The action's own fields, above the reason. */
  children?: ReactNode;
  /** False keeps the action off while those fields are incomplete. */
  isValid?: boolean;
  confirmLabel: string;
  /** Red is for what takes something away; making something new is not. */
  tone?: "danger" | "primary";
  isBusy?: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

/** A reason, and a typed confirmation where asked, for actions that change something (PRD §7). */
export function ConfirmDialog({ title, description, phrase, children, isValid = true, confirmLabel, tone = "danger", isBusy = false, onConfirm, onClose }: ConfirmDialogProps) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState("");
  const [reason, setReason] = useState("");
  const isReady = isValid && (phrase === undefined || typed === phrase) && reason.trim() !== "";
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isReady && !isBusy) onConfirm(reason.trim());
  };
  return (
    <Dialog title={title} onClose={onClose} isLocked={isBusy}>
      <form className="pc-form" onSubmit={submit}>
        <p>{description}</p>
        {children}
        <TextField id="confirm-reason" label={t("confirm.reason")} hint={t("confirm.reasonHint")} value={reason} maxLength={REASON_MAX} onChange={(event) => setReason(event.target.value)} />
        {phrase === undefined ? null : (
          <TextField id="confirm-phrase" label={t("confirm.phrase", { phrase })} value={typed} autoComplete="off" spellCheck={false} onChange={(event) => setTyped(event.target.value)} />
        )}
        <div className="pc-dialog__actions">
          <Button variant="ghost" onClick={onClose} disabled={isBusy}>{t("common.cancel")}</Button>
          <Button type="submit" variant={tone} disabled={!isReady} isLoading={isBusy}>{confirmLabel}</Button>
        </div>
      </form>
    </Dialog>
  );
}
