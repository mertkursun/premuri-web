import { BedDouble, BookLock, Building2, CalendarClock, ClipboardList, Contact, NotebookPen, ScanQrCode, TableProperties, Timer, UserCog, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useFacilityMode } from "../../hooks/facility/useFacilityMode";
import { railItem, SPRING } from "../../motion";
import { facilityMenuFor, type FacilityPageId } from "../../routes/facilityPaths";
import { useConsoleLocation } from "../../routes/location";
import { ConsoleLink } from "../../routes/Redirect";
import type { ConsoleRole } from "../../types/org";

const ICONS: Partial<Record<FacilityPageId, LucideIcon>> = { board: Building2, residents: Contact, beds: BedDouble, roster: CalendarClock, duty: Timer, unitStaff: UserCog, meds: TableProperties, orders: ClipboardList, controlled: BookLock, handover: NotebookPen, wristbands: ScanQrCode };

/**
 * The facility group of the rail (DESIGN-CARE-HOME §2.1). Renders nothing unless the chosen organisation is in
 * facility mode: a home-care organisation, the demo and a server without the migrations get the rail they always had.
 */
export function FacilityRailSection({ role, onNavigate }: { role: ConsoleRole; onNavigate?: () => void }) {
  const { t } = useTranslation("console");
  const { path } = useConsoleLocation();
  const { isOn } = useFacilityMode();
  if (!isOn) return null;
  const items = facilityMenuFor(role);
  /* The longest matching address wins: the bed map is not "the board". */
  const active = [...items].filter((item) => path === item.path || path.startsWith(`${item.path}/`)).sort((a, b) => b.path.length - a.path.length)[0]?.id ?? null;
  return (
    <div className="pc-rail__section">
      <p className="pc-rail__heading">{t("facility.menu.heading")}</p>
      <ul>
        {items.map((item) => {
          const Icon = ICONS[item.id] ?? Building2;
          const isActive = item.id === active;
          return (
            <motion.li key={item.id} variants={railItem}>
              <ConsoleLink className="pc-rail__item" onClick={onNavigate} to={item.path} title={t(item.titleKey)} aria-current={isActive ? "page" : undefined}>
                {isActive ? <motion.span className="pc-rail__indicator" layoutId="rail-active" transition={SPRING.layout} aria-hidden="true" /> : null}
                <Icon size={18} aria-hidden="true" />
                <span>{t(item.titleKey)}</span>
              </ConsoleLink>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
