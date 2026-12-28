import { useEffect, useId, useRef, type ReactNode } from "react";

interface DialogProps {
  title: string;
  /** Escape and the cancel button. Ignored while `isLocked`. */
  onClose: () => void;
  isLocked?: boolean;
  isWide?: boolean;
  children: ReactNode;
}

/** A native modal dialog, mounted only while open: focus moves in, the page is inert, focus returns to the trigger. */
export function Dialog({ title, onClose, isLocked = false, isWide = false, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const returnTo = document.activeElement;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      dialog?.close();
      if (returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={isWide ? "pc-dialog pc-dialog--wide" : "pc-dialog"}
      aria-labelledby={titleId}
      onCancel={(event) => {
        /* A dialog opened from inside this one cancels itself only. */
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        if (!isLocked) onClose();
      }}
    >
      <h2 id={titleId} className="pc-dialog__title">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
