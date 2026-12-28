import { Siren, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ConsoleLink } from "../../routes/Redirect";
import type { UnitOverview } from "../../types/facility";
import { OccupancyBar } from "./OccupancyBar";

/**
 * One unit on the facility board: occupancy, people present, staff on duty and open alerts. Numbers only (no clinical
 * content). The heading leads to the bed map of that unit.
 */
export function UnitCard({ row, href }: { row: UnitOverview; href: string }) {
  const { t } = useTranslation("console");
  const name = row.unitName ?? t("facility.board.unnamedUnit");
  return (
    <article className="pc-card pc-unitcard">
      <header className="pc-unitcard__head">
        <h2 className="pc-unitcard__title">
          <ConsoleLink className="pc-link pc-link--strong" to={href}>{name}</ConsoleLink>
        </h2>
        {row.openAlerts > 0 ? (
          <span className="pc-tag pc-tag--warning">
            <Siren size={14} aria-hidden="true" />
            {t("facility.board.openAlerts", { count: row.openAlerts })}
          </span>
        ) : null}
      </header>
      <OccupancyBar row={row} isCompact shape="tiles" />
      <p className="pc-unitcard__facts pc-num">
        <Users size={16} aria-hidden="true" />
        {t("facility.board.present", { count: row.residentsPresent })} · {t("facility.board.onDuty", { count: row.onDuty, staff: row.staff })}
      </p>
      {row.onDuty === 0 && row.residentsPresent > 0 ? <p className="pc-cell-warning">{t("facility.board.nobodyOnDuty")}</p> : null}
    </article>
  );
}
