import { PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { motion } from "motion/react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { LogoMark } from "../../console/components/auth/LogoMark";
import { useRailCollapsed } from "../../console/hooks/useRailCollapsed";
import { useRailTip } from "../../console/hooks/useRailTip";
import { railItem, railItems, SPRING } from "../../console/motion";
import { Link } from "./Link";
import { NAV } from "./nav";

interface RailProps {
  /** The entry that is current. */
  section: string;
  /** Only in the menu drawer of a narrow window: its close button, and a chosen page closes it too. */
  onClose?: () => void;
}

/** The console's rail (RailNav) with the panel's own entries: same markup, fold, tips and motion. */
export function Rail({ section, onClose }: RailProps) {
  const { t } = useTranslation();
  const { isCollapsed, toggleCollapsed } = useRailCollapsed();
  const isFolded = isCollapsed && !onClose;
  const { tip, handlers } = useRailTip(!onClose);
  const ToggleIcon = isFolded ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = t(isFolded ? "nav.expand" : "nav.collapse");
  return (
    <motion.aside className={isFolded ? "pc-rail pc-rail--collapsed" : "pc-rail"} layoutId={onClose ? undefined : "pc-rail"} transition={SPRING.door} {...handlers}>
      <div className="pc-rail__brand">
        <LogoMark size={28} />
        <span className="pc-wordmark">
          {t("brand.wordmark")} <span className="pc-wordmark__product">{t("brand.wordmarkProduct")}</span>
        </span>
        {onClose ? (
          <button type="button" className="pc-icon-btn pc-rail__close" aria-label={t("nav.close")} onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <nav className="pc-rail__nav" aria-label={t("nav.menu")}>
        <motion.div variants={railItems} initial="hidden" animate="shown">
          {NAV.map((group) => (
            <div className="pc-rail__section" key={group.heading}>
              <p className="pc-rail__heading">{t(group.heading)}</p>
              <ul>
                {group.items.map(({ href, label, icon: Icon }) => {
                  const isActive = href === section;
                  return (
                    <motion.li key={href} variants={railItem}>
                      <Link className="pc-rail__item" href={href} onClick={onClose} data-rail-tip={t(label)} aria-current={isActive ? "page" : undefined}>
                        {isActive ? <motion.span className="pc-rail__indicator" layoutId="rail-active" transition={SPRING.layout} aria-hidden="true" /> : null}
                        <Icon size={18} aria-hidden="true" />
                        <span>{t(label)}</span>
                      </Link>
                    </motion.li>
                  );
                })}
              </ul>
            </div>
          ))}
        </motion.div>
      </nav>
      {onClose ? null : (
        <div className="pc-rail__account">
          <button type="button" className="pc-rail__signout pc-rail__fold" aria-expanded={!isFolded} data-rail-tip={toggleLabel} onClick={toggleCollapsed}>
            <ToggleIcon size={18} aria-hidden="true" />
            <span>{toggleLabel}</span>
          </button>
        </div>
      )}
      {/* In the panel root, not in the rail: the page's cards would otherwise paint over it. */}
      {tip
        ? createPortal(
            <span className="pc-rail__tip" style={{ top: tip.top, left: tip.left }} aria-hidden="true">{tip.label}</span>,
            document.querySelector(".pc") ?? document.body,
          )
        : null}
    </motion.aside>
  );
}
