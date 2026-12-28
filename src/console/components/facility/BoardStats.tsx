import { BedDouble, Contact, Percent, Siren, Timer, Users, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { freeCount } from "../../lib/facility/bedMap";
import { FACILITY_PATHS } from "../../routes/facilityPaths";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import type { UnitOverview } from "../../types/facility";
import { CountUp } from "../ui/CountUp";

const PERCENT = 100;

interface Stat { id: string; icon: LucideIcon; value: number; suffix?: string; note: string; to: string; tone?: "warning" }

/** The building in six numbers, each a way into its page. Same figures as the ring and the unit cards, summed. */
export function BoardStats({ total, unitCount, hrefOf }: { total: UnitOverview; unitCount: number; hrefOf: (path: string) => string }) {
  const { t } = useTranslation("console");
  const away = Math.max(0, total.bedsOccupied - total.residentsPresent);
  const rate = total.bedsUsable > 0 ? Math.round((total.bedsOccupied / total.bedsUsable) * PERCENT) : 0;
  const stats: Stat[] = [
    { id: "residents", icon: Contact, value: total.bedsOccupied, note: t("facility.board.stats.residentsNote", { present: total.residentsPresent, away }), to: hrefOf(FACILITY_PATHS.residents) },
    { id: "rate", icon: Percent, value: rate, suffix: "%", note: t("facility.board.stats.rateNote", { occupied: total.bedsOccupied, usable: total.bedsUsable }), to: hrefOf(FACILITY_PATHS.beds) },
    { id: "free", icon: BedDouble, value: freeCount(total), note: t("facility.board.stats.freeNote", { count: unitCount }), to: hrefOf(FACILITY_PATHS.beds) },
    { id: "staff", icon: Users, value: total.staff, note: t("facility.board.stats.staffNote"), to: hrefOf(FACILITY_PATHS.unitStaff) },
    { id: "onDuty", icon: Timer, value: total.onDuty, note: t("facility.board.stats.onDutyNote", { staff: total.staff }), to: hrefOf(FACILITY_PATHS.duty) },
    { id: "alerts", icon: Siren, value: total.openAlerts, note: t(total.openAlerts > 0 ? "facility.board.stats.alertsNote" : "facility.board.noAlerts"), to: PATHS.alerts, tone: total.openAlerts > 0 ? "warning" : undefined },
  ];
  return (
    <ul className="pc-boardstats" aria-label={t("facility.board.stats.label")}>
      {stats.map((stat, index) => (
        <li key={stat.id} style={{ animationDelay: `${index * 60}ms` }}>
          <ConsoleLink className="pc-card pc-boardstat" to={stat.to} data-tone={stat.tone}>
            <span className="pc-boardstat__label">
              <span className="pc-boardstat__icon" aria-hidden="true"><stat.icon size={16} /></span>
              {t(`facility.board.stats.${stat.id}`)}
            </span>
            <span className="pc-boardstat__value">
              <CountUp value={stat.value} />
              {stat.suffix ? <small>{stat.suffix}</small> : null}
            </span>
            <span className="pc-boardstat__note pc-num">{stat.note}</span>
          </ConsoleLink>
        </li>
      ))}
    </ul>
  );
}
