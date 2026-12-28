import { PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { motion } from "motion/react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useRailCollapsed } from "../../hooks/useRailCollapsed";
import { useRailTip } from "../../hooks/useRailTip";
import { railItem, railItems, SPRING } from "../../motion";
import { useConsoleLocation } from "../../routes/location";
import { importRailPath } from "../../routes/importPath";
import { ConsoleLink } from "../../routes/Redirect";
import type { ConsoleRole } from "../../types/org";
import { LogoMark } from "../auth/LogoMark";
import { FacilityRailSection } from "../facility/FacilityRailSection";
import { useAssessmentMenu } from "../../hooks/facility/assessmentQueries";
import { useIsFacilityRail } from "../../hooks/facility/useOrgMix";
import { activeRailId, facilityRail, type RailSection } from "./facilityRail";
import { activeItemId, menuForRole, type MenuSection } from "./menu";
import { INSPECTION_ITEM, withInspection } from "./inspectionRail";
import { useHasFeature } from "../../hooks/useConsoleAi";

const SECTIONS: readonly MenuSection[] = ["operations", "management"];

interface RailNavProps {
  role: ConsoleRole;
  /** Open alerts of the organization, shown on the alerts item. */
  openAlerts?: number;
  /** Only in the menu drawer (< 1024 px): its close button, and a chosen page closes it too. */
  onClose?: () => void;
}

/** Gece rayı (DESIGN-CONSOLE §1, §7 RailNav): dark in every theme, items filtered by role, the selected light slides. */
export function RailNav({ role, openAlerts = 0, onClose }: RailNavProps) {
  const { t } = useTranslation("console");
  const { path, query } = useConsoleLocation();
  /* The list import has no item of its own: the page it fills stays lit. */
  const at = importRailPath(path, query);
  const items = menuForRole(role);
  /* A facility without home-care patients gets its own three groups; everybody else the rail they always had. */
  const isFacilityRail = useIsFacilityRail();
  const hasAssessmentForms = useAssessmentMenu(role);
  const hasInspection = useHasFeature("inspection");
  const built: RailSection[] = isFacilityRail
    ? facilityRail(role, hasAssessmentForms ? ["assessmentForms"] : [])
    : SECTIONS.map((id) => ({ id, items: items.filter((item) => item.section === id).map((item) => ({ id: item.id, labelKey: `menu.items.${item.labelKey}`, href: item.href, icon: item.icon })) }));
  const sections = hasInspection ? withInspection(built) : built;
  const active = isFacilityRail ? activeRailId(sections, at.path) : activeItemId(hasInspection ? [...items, INSPECTION_ITEM] : items, at.path, at.view);
  const { isCollapsed, toggleCollapsed } = useRailCollapsed();
  // The drawer (< 1024 px) always shows the full menu.
  const isFolded = isCollapsed && !onClose;
  const ToggleIcon = isFolded ? PanelLeftOpen : PanelLeftClose;
  const { tip, handlers } = useRailTip(!onClose);
  return (
    <motion.aside className={isFolded ? "pc-rail pc-rail--collapsed" : "pc-rail"} layoutId={onClose ? undefined : "pc-rail"} transition={SPRING.door} {...handlers}>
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
      <nav className="pc-rail__nav" aria-label={t("shell.nav")}>
        <motion.div variants={railItems} initial="hidden" animate="shown">
          {sections.map((section) => {
            if (section.items.length === 0) return null;
            return (
              <div key={section.id} className="pc-rail__section">
                <p className="pc-rail__heading">{t(`shell.${section.id}`)}</p>
                <ul>
                  {section.items.map((item) => {
                    const isActive = item.id === active;
                    const Icon = item.icon;
                    return (
                      <motion.li key={item.id} variants={railItem}>
                        <ConsoleLink className="pc-rail__item" onClick={onClose} to={item.href} data-rail-tip={t(item.labelKey)} aria-current={isActive ? "page" : undefined}>
                          {isActive ? <motion.span className="pc-rail__indicator" layoutId="rail-active" transition={SPRING.layout} aria-hidden="true" /> : null}
                          <Icon size={18} aria-hidden="true" />
                          <span>{t(item.labelKey)}</span>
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
          {isFacilityRail ? null : <FacilityRailSection role={role} onNavigate={onClose} />}
        </motion.div>
      </nav>
      {/* The organisation, the account and the way out are in the top bar (AccountMenu); the drawer has no fold. */}
      {onClose ? null : (
        <div className="pc-rail__account">
          <button type="button" className="pc-rail__signout pc-rail__fold" aria-expanded={!isFolded} data-rail-tip={t(isFolded ? "shell.expandRail" : "shell.collapseRail")} onClick={toggleCollapsed}>
            <ToggleIcon size={18} aria-hidden="true" />
            <span>{t(isFolded ? "shell.expandRail" : "shell.collapseRail")}</span>
          </button>
        </div>
      )}
      {/* In the console root, not in the rail: the page's cards would otherwise paint over it. */}
      {tip
        ? createPortal(
            <span className="pc-rail__tip" style={{ top: tip.top, left: tip.left }} aria-hidden="true">
              {tip.label}
            </span>,
            document.querySelector(".pc") ?? document.body,
          )
        : null}
    </motion.aside>
  );
}
