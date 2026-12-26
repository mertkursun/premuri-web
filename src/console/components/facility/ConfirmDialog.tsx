import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useOrgAction } from "../../hooks/useOrgAction";
import type { OrgResult } from "../../services/orgSession";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";

interface ConfirmDialogProps {
  /** Names the action and its object ("204 · B yatağı silinsin mi?"). */
  title: string;
  /** What is lost or changed. */
  children: ReactNode;
  /** Verb + object. */
  confirmLabel: string;
  isDanger?: boolean;
  /** The action cannot be taken as things stand: the body says why, and only the way out is offered. */
  isBlocked?: boolean;
  refresh?: readonly (readonly unknown[])[];
  onConfirm: () => Promise<OrgResult<unknown>>;
  onDone?: () => void;
  onClose: () => void;
}

/** A write that is asked about first. A refusal of the server stays in the dialog, next to the way out. */
export function ConfirmDialog({ title, children, confirmLabel, isDanger = false, isBlocked = false, refresh = [], onConfirm, onDone, onClose }: ConfirmDialogProps) {
  const { t } = useTranslation("console");
  const { run, isPending, error } = useOrgAction();
  const confirm = async () => {
    if (isPending) return;
    const result = await run(onConfirm, refresh);
    if (!result.ok) return;
    onDone?.();
    onClose();
  };
  return (
    <Dialog title={title} onClose={onClose} isLocked={isPending}>
      <div className="pc-form">
        <div className="pc-dialog__notice">{children}</div>
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t(isBlocked ? "common.close" : "common.cancel")}</Button>
          {isBlocked ? null : <Button variant={isDanger ? "danger" : "primary"} isLoading={isPending} onClick={() => void confirm()}>{confirmLabel}</Button>}
        </div>
      </div>
    </Dialog>
  );
}
