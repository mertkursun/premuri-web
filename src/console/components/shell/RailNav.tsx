import { LogOut, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useRailCollapsed } from "../../hooks/useRailCollapsed";
import { railItem, railItems, SPRING } from "../../motion";
import { useConsoleLocation } from "../../routes/location";
import { ConsoleLink } from "../../routes/Redirect";
import type { ConsoleRole } from "../../types/org";
import { LogoMark } from "../auth/LogoMark";
import { FacilityRailSection } from "../facility/FacilityRailSection";
import { OrgKindLabel } from "../facility/OrgKindLabel";
import { activeItemId, menuForRole, type MenuSection } from "./menu";
import { OrgSwitcher } from "./OrgSwitcher";

const SECTIONS: readonly MenuSection[] = ["operations", "management"];

interface RailNavProps {
  role: ConsoleRole;
  /** Open alerts of the organization, shown on the alerts item. */
  openAlerts?: number;
  email: string | null;
  onSignOut: () => void;
  /** Only in the menu drawer (< 1024 px): its close button, and a chosen page closes it too. */
  onClose?: () => void;
}

/** Gece rayı (DESIGN-CONSOLE §1, §7 RailNav): dark in every theme, items filtered by role, the selected light slides. */
export function RailNav({ role, openAlerts = 0, email, onSignOut, onClose }: RailNavProps) {
  const { t } = useTranslation("console");
  const { path, query } = useConsoleLocation();
  const items = menuForRole(role);
  const active = activeItemId(items, path, query.get("view"));
  const { isCollapsed, toggleCollapsed } = useRailCollapsed();
  // The drawer (< 1024 px) always shows the full menu.
  const isFolded = isCollapsed && !onClose;
  const ToggleIcon = isFolded ? PanelLeftOpen : PanelLeftClose;
  return (
    <motion.aside className={isFolded ? "pc-rail pc-rail--collapsed" : "pc-rail"} layoutId={onClose ? undefined : "pc-rail"} transition={SPRING.door}>
      <div className="pc-rail__brand">
        <LogoMark size={28} />
        <span className="pc-wordmark">
          {t("brand.name")} <span className="pc-wordmark__product">{t("brand.product")}</span>
        </span>
        {onClose ? (
          <button type="button" className="pc-icon-btn pc-rail__close" aria-label={t("shell.closeMenu")} onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <OrgSwitcher />
      <OrgKindLabel />
      <nav className="pc-rail__nav" aria-label={t("shell.nav")}>
        <motion.div variants={railItems} initial="hidden" animate="shown">
          {SECTIONS.map((section) => {
            const sectionItems = items.filter((item) => item.section === section);
            if (sectionItems.length === 0) return null;
            return (
              <div key={section} className="pc-rail__section">
                <p className="pc-rail__heading">{t(`shell.${section}`)}</p>
                <ul>
                  {sectionItems.map((item) => {
                    const isActive = item.id === active;
                    const Icon = item.icon;
                    return (
                      <motion.li key={item.id} variants={railItem}>
                        <ConsoleLink className="pc-rail__item" onClick={onClose} to={item.href} title={t(`menu.items.${item.labelKey}`)} aria-current={isActive ? "page" : undefined}>
                          {isActive ? <motion.span className="pc-rail__indicator" layoutId="rail-active" transition={SPRING.layout} aria-hidden="true" /> : null}
                          <Icon size={18} aria-hidden="true" />
                          <span>{t(`menu.items.${item.labelKey}`)}</span>
                          {item.id === "alerts" && openAlerts > 0 ? (
                            <span className="pc-rail__badge pc-num" aria-label={t("shell.openAlerts", { count: openAlerts })}>
                              {openAlerts}
                            </span>
                          ) : null}
                        </ConsoleLink>
                      </motion.li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          <FacilityRailSection role={role} onNavigate={onClose} />
        </motion.div>
      </nav>
      <div className="pc-rail__account">
        <p className="pc-rail__email" title={email ?? undefined}>
          {email}
        </p>
        <button type="button" className="pc-rail__signout" onClick={onSignOut}>
          <LogOut size={18} aria-hidden="true" />
          <span>{t("shell.signOut")}</span>
        </button>
        {onClose ? null : (
          <button type="button" className="pc-rail__signout pc-rail__fold" aria-expanded={!isFolded} title={t(isFolded ? "shell.expandRail" : "shell.collapseRail")} onClick={toggleCollapsed}>
            <ToggleIcon size={18} aria-hidden="true" />
            <span>{t(isFolded ? "shell.expandRail" : "shell.collapseRail")}</span>
          </button>
        )}
      </div>
    </motion.aside>
  );
}
