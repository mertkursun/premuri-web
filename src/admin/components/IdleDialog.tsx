import { useTranslation } from "react-i18next";
import { Button } from "../../console/components/ui/Button";
import { Dialog } from "../../console/components/ui/Dialog";

interface IdleDialogProps {
  secondsLeft: number;
  onKeep: () => void;
  onSignOut: () => void;
}

/** Warning before the idle sign-out; Escape means "stay signed in". */
export function IdleDialog({ secondsLeft, onKeep, onSignOut }: IdleDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog title={t("idle.title")} onClose={onKeep}>
      <p className="pc-num">{t("idle.body", { count: secondsLeft })}</p>
      <div className="pc-dialog__actions">
        <Button variant="ghost" onClick={onSignOut}>{t("common.signOut")}</Button>
        <Button onClick={onKeep} autoFocus>{t("idle.keep")}</Button>
      </div>
    </Dialog>
  );
}
