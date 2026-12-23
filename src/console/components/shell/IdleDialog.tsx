import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../ui/Button";

interface IdleDialogProps {
  isOpen: boolean;
  secondsLeft: number;
  onKeep: () => void;
  onSignOut: () => void;
}

/**
 * The 60-second warning before the idle sign-out (DESIGN-CONSOLE §8.0, WCAG 2.2.1). A native modal `<dialog>`: focus moves
 * in, the page behind is inert; Escape counts as "stay signed in" so it never signs anyone out by accident.
 */
export function IdleDialog({ isOpen, secondsLeft, onKeep, onSignOut }: IdleDialogProps) {
  const { t } = useTranslation("console");
  const ref = useRef<HTMLDialogElement>(null);
  const returnTo = useRef<Element | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      returnTo.current = document.activeElement;
      dialog.showModal();
    }
    if (!isOpen && dialog.open) {
      dialog.close();
      if (returnTo.current instanceof HTMLElement) returnTo.current.focus();
    }
  }, [isOpen]);

  return (
    <dialog
      ref={ref}
      className="pc-dialog"
      aria-labelledby="idle-title"
      aria-describedby="idle-body"
      onCancel={(event) => {
        event.preventDefault();
        onKeep();
      }}
    >
      <h2 id="idle-title" className="pc-dialog__title">
        {t("idle.title")}
      </h2>
      <p id="idle-body" className="pc-num">
        {t("idle.body", { count: secondsLeft })}
      </p>
      <div className="pc-dialog__actions">
        <Button variant="ghost" onClick={onSignOut}>
          {t("idle.signOut")}
        </Button>
        <Button onClick={onKeep} autoFocus>
          {t("idle.keep")}
        </Button>
      </div>
    </dialog>
  );
}
