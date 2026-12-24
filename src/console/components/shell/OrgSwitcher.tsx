import { Check, ChevronsUpDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { orderOrgs } from "../../auth/loginFlow";
import { useOrg } from "../../auth/orgContext";
import { DUR, EASE_OUT } from "../../motion";
import { goTo } from "../../routes/location";
import { PATHS } from "../../routes/paths";
import { isConsoleMembership } from "../../types/org";
import { initials } from "../auth/format";

/**
 * Kurum değiştirici (DESIGN-CONSOLE §7): a plain name for one organization, a menu button for several. The popup is a
 * list of buttons (Tab / Enter); Escape closes it and returns focus to the trigger.
 */
export function OrgSwitcher() {
  const { t, i18n } = useTranslation("console");
  const org = useOrg();
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const locale = i18n.language === "en" ? "en" : "tr";
  const orgs = orderOrgs(org.memberships.filter(isConsoleMembership), org.lastUsedOrgId, locale);
  const current = org.selected;

  useEffect(() => {
    if (!isOpen) return undefined;
    listRef.current?.querySelector<HTMLButtonElement>("button[aria-current='true'], button")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      /* Inside the menu drawer the same key would also close the drawer. */
      event.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!listRef.current?.contains(target) && !triggerRef.current?.contains(target)) setIsOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [isOpen]);

  if (!current) return null;
  const badge = (name: string) => (
    <span className="pc-switch__initials" aria-hidden="true">
      {initials(name, locale)}
    </span>
  );
  if (orgs.length < 2) {
    return (
      <div className="pc-switch pc-switch--static">
        {badge(current.orgName)}
        <span className="pc-switch__name">{current.orgName}</span>
      </div>
    );
  }

  const choose = (orgId: string) => {
    setIsOpen(false);
    triggerRef.current?.focus();
    if (orgId === current.orgId) return;
    org.selectOrg(orgId);
    goTo(PATHS.home);
  };

  return (
    <div className="pc-switch">
      <button ref={triggerRef} type="button" className="pc-switch__trigger" aria-expanded={isOpen} aria-controls={listId} aria-label={`${t("shell.orgSwitch")}: ${current.orgName}`} onClick={() => setIsOpen((was) => !was)}>
        {badge(current.orgName)}
        <span className="pc-switch__name">{current.orgName}</span>
        <ChevronsUpDown size={16} aria-hidden="true" />
      </button>
      <AnimatePresence>
        {isOpen ? (
          <motion.div
            ref={listRef}
            id={listId}
            className="pc-switch__menu"
            role="group"
            aria-label={t("shell.orgList")}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: DUR.quick, ease: EASE_OUT } }}
            exit={{ opacity: 0, transition: { duration: DUR.exit } }}
          >
            {orgs.map((m) => (
              <button key={m.orgId} type="button" className="pc-switch__option" aria-current={m.orgId === current.orgId || undefined} onClick={() => choose(m.orgId)}>
                {badge(m.orgName)}
                <span className="pc-switch__option-text">
                  <span>{m.orgName}</span>
                  <span className="pc-switch__role">{t(`roles.${m.role}`)}</span>
                </span>
                {m.orgId === current.orgId ? <Check size={16} aria-hidden="true" /> : null}
              </button>
            ))}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
