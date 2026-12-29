import { ChevronDown, LogOut } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { DUR, EASE_OUT } from "../../console/motion";

/** The console's account menu (AccountMenu) without organisations: who is signed in, and the way out. */
export function AccountMenu({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!isOpen) return undefined;
    itemRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Tab") setIsOpen(false);
      if (event.key !== "Escape") return;
      event.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [isOpen]);

  const badge = <span className="pc-switch__initials" aria-hidden="true">{email.charAt(0).toLocaleUpperCase("tr")}</span>;
  return (
    <div className="pc-account" ref={rootRef}>
      <button ref={triggerRef} type="button" className="pc-account__trigger" aria-haspopup="menu" aria-expanded={isOpen} aria-controls={isOpen ? panelId : undefined}
        aria-label={`${t("account.menu")}: ${email}`} title={email} onClick={() => setIsOpen((was) => !was)}>
        {badge}
        <span className="pc-account__text">
          <span className="pc-account__name">{t("account.role")}</span>
          <span className="pc-account__meta"><span className="pc-orgkind">{email}</span></span>
        </span>
        <ChevronDown className="pc-account__chevron" size={16} aria-hidden="true" />
      </button>
      <AnimatePresence>
        {isOpen ? (
          <motion.div id={panelId} className="pc-account__panel" initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: DUR.quick, ease: EASE_OUT } }} exit={{ opacity: 0, transition: { duration: DUR.exit } }}>
            <div className="pc-account__head">
              {badge}
              <div className="pc-account__who">
                <p className="pc-account__org">{t("account.role")}</p>
                <p className="pc-account__email">{email}</p>
              </div>
            </div>
            <div className="pc-account__menu" role="menu" aria-label={t("account.menu")}>
              <button ref={itemRef} type="button" className="pc-account__item" role="menuitem" tabIndex={-1} onClick={onSignOut}>
                <LogOut size={18} aria-hidden="true" />
                <span>{t("common.signOut")}</span>
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
