import { Check, ChevronDown, LogOut, Settings } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { orderOrgs } from "../../auth/loginFlow";
import { useOrg } from "../../auth/orgContext";
import { DUR, EASE_OUT } from "../../motion";
import { goTo } from "../../routes/location";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import { isConsoleMembership, isConsoleRole } from "../../types/org";
import { initials } from "../auth/format";
import { OrgKindLabel } from "../facility/OrgKindLabel";
import { LiveStatus } from "../ui/LiveStatus";
import { canOpen } from "./menu";

interface AccountMenuProps {
  email: string | null;
  onSignOut: () => void;
}

const ITEMS = "[role='menuitem'], [role='menuitemradio']";

/**
 * The organisation and the account, at the end of the top bar: a menu button whose popup names the organisation, its
 * kind and the signed-in address, then offers the other organisations (only when there are several), the settings and
 * the way out. Arrow keys, Home and End move between the items; Escape closes and returns focus to the button.
 */
export function AccountMenu({ email, onSignOut }: AccountMenuProps) {
  const { t, i18n } = useTranslation("console");
  const org = useOrg();
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const locale = i18n.language === "en" ? "en" : "tr";
  const orgs = orderOrgs(org.memberships.filter(isConsoleMembership), org.lastUsedOrgId, locale);
  const current = org.selected;

  useEffect(() => {
    if (!isOpen) return undefined;
    menuRef.current?.querySelector<HTMLElement>(ITEMS)?.focus();
    const onKey = (event: KeyboardEvent) => {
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

  if (!current) return null;
  const close = () => setIsOpen(false);
  const badge = (name: string) => (
    <span className="pc-switch__initials" aria-hidden="true">
      {initials(name, locale)}
    </span>
  );
  const choose = (orgId: string) => {
    close();
    triggerRef.current?.focus();
    if (orgId === current.orgId) return;
    org.selectOrg(orgId);
    goTo(PATHS.home);
  };
  const onMenuKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>(ITEMS) ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: (at + 1) % items.length, ArrowUp: (at - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[event.key];
    if (event.key === "Tab") close();
    if (to === undefined || items.length === 0) return;
    event.preventDefault();
    items[to]?.focus();
  };
  const canOpenSettings = isConsoleRole(current.role) && canOpen(PATHS.settings, current.role);

  return (
    <div className="pc-account" ref={rootRef}>
      <button ref={triggerRef} type="button" className="pc-account__trigger" aria-haspopup="menu" aria-expanded={isOpen} aria-controls={isOpen ? panelId : undefined} aria-label={`${t("shell.accountMenu")}: ${current.orgName}`} title={current.orgName} onClick={() => setIsOpen((was) => !was)}>
        {badge(current.orgName)}
        <span className="pc-account__text">
          <span className="pc-account__name">{current.orgName}</span>
          <span className="pc-account__meta">
            <OrgKindLabel />
            <LiveStatus />
          </span>
        </span>
        <ChevronDown className="pc-account__chevron" size={16} aria-hidden="true" />
      </button>
      <AnimatePresence>
        {isOpen ? (
          <motion.div
            id={panelId}
            className="pc-account__panel"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: DUR.quick, ease: EASE_OUT } }}
            exit={{ opacity: 0, transition: { duration: DUR.exit } }}
          >
            <div className="pc-account__head">
              {badge(current.orgName)}
              <div className="pc-account__who">
                <p className="pc-account__org">{current.orgName}</p>
                <OrgKindLabel />
                {email ? <p className="pc-account__email">{email}</p> : null}
              </div>
            </div>
            <div ref={menuRef} className="pc-account__menu" role="menu" aria-label={t("shell.account")} onKeyDown={onMenuKey}>
              {orgs.length > 1 ? (
                <div className="pc-account__group" role="group" aria-label={t("shell.orgList")}>
                  <p className="pc-account__label" aria-hidden="true">{t("shell.orgSwitch")}</p>
                  {orgs.map((m) => (
                    <button key={m.orgId} type="button" className="pc-account__item" role="menuitemradio" aria-checked={m.orgId === current.orgId} tabIndex={-1} onClick={() => choose(m.orgId)}>
                      {badge(m.orgName)}
                      <span className="pc-account__item-text">
                        <span>{m.orgName}</span>
                        <span className="pc-account__role">{t(`roles.${m.role}`)}</span>
                      </span>
                      {m.orgId === current.orgId ? <Check size={16} aria-hidden="true" /> : null}
                    </button>
                  ))}
                </div>
              ) : null}
              {canOpenSettings ? (
                <ConsoleLink className="pc-account__item" role="menuitem" tabIndex={-1} to={PATHS.settings} onClick={close}>
                  <Settings size={18} aria-hidden="true" />
                  <span>{t("menu.items.settings")}</span>
                </ConsoleLink>
              ) : null}
              <button
                type="button"
                className="pc-account__item"
                role="menuitem"
                tabIndex={-1}
                onClick={() => {
                  close();
                  onSignOut();
                }}
              >
                <LogOut size={18} aria-hidden="true" />
                <span>{t("shell.signOut")}</span>
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
