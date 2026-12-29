import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { drawerEnd, drawerTop } from "../../motion";

interface DrawerProps {
  isOpen: boolean;
  /** `top` drops from the top bar (menu), `end` comes from the side (details). */
  side: "top" | "end";
  label: string;
  /** Escape, the backdrop and the content's own close button. */
  onClose: () => void;
  /** Where focus belongs after closing when the opener itself is not the answer. */
  returnFocus?: () => HTMLElement | null;
  children: ReactNode;
}

/** The page heading takes the focus when the opener is gone or the page changed. */
const focusHeading = () => document.getElementById("pc-title")?.focus({ preventScroll: true });

/** A native modal sheet for narrow windows: the page behind is inert, focus stays inside and returns on closing (DESIGN-CONSOLE §7, §13.10). */
export function Drawer({ isOpen, ...sheet }: DrawerProps) {
  return <AnimatePresence>{isOpen ? <Sheet key="sheet" {...sheet} /> : null}</AnimatePresence>;
}

function Sheet({ side, label, onClose, returnFocus, children }: Omit<DrawerProps, "isOpen">) {
  const ref = useRef<HTMLDialogElement>(null);
  const isPresent = useIsPresent();
  const findTarget = useRef(returnFocus);
  useEffect(() => {
    findTarget.current = returnFocus;
  });
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    const openedAt = window.location.pathname;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      dialog?.close();
      const target = findTarget.current?.() ?? opener;
      const isUsable = target instanceof HTMLElement && target.isConnected && target !== document.body;
      if (isUsable && window.location.pathname === openedAt) target.focus();
      else focusHeading();
    };
  }, []);
  const close = () => {
    if (isPresent) onClose();
  };
  return (
    <motion.dialog
      ref={ref}
      className={`pc-drawer pc-drawer--${side}`}
      aria-label={label}
      variants={side === "top" ? drawerTop : drawerEnd}
      initial="hidden"
      animate="shown"
      exit="gone"
      onCancel={(event) => {
        /* A dialog opened from inside the sheet cancels itself only. */
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        close();
      }}
      onClose={(event) => {
        /* The browser may close it by itself (a second Escape); the state has to follow. */
        if (!event.currentTarget.open) close();
      }}
      onClick={(event) => {
        /* The body fills the sheet, so only the backdrop hits the dialog element itself. */
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="pc-drawer__body">{children}</div>
    </motion.dialog>
  );
}
