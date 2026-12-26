import { useTranslation } from "react-i18next";
import { freeCount, occupancyShare } from "../../lib/facility/bedMap";
import type { UnitOverview } from "../../types/facility";

/**
 * Occupancy as a bar (DESIGN-CARE-HOME §4.4; a bar, not a ring): "30 / 32 yatak" and, below, who holds a bed from
 * outside and how many are free. The numbers are the message; the bar is decoration for the eye.
 */
export function OccupancyBar({ row, isCompact = false }: { row: Pick<UnitOverview, "bedsUsable" | "bedsOccupied" | "bedsReserved" | "bedsOutOfService">; isCompact?: boolean }) {
  const { t } = useTranslation("console");
  const notes = [
    row.bedsReserved > 0 ? t("facility.occupancy.reserved", { count: row.bedsReserved }) : null,
    t("facility.occupancy.free", { count: freeCount(row) }),
    row.bedsOutOfService > 0 ? t("facility.occupancy.out", { count: row.bedsOutOfService }) : null,
  ].filter((note): note is string => note !== null);
  return (
    <div className={isCompact ? "pc-occupancy pc-occupancy--compact" : "pc-occupancy"}>
      <p className="pc-occupancy__count pc-num">{t("facility.occupancy.count", { occupied: row.bedsOccupied, usable: row.bedsUsable })}</p>
      <div className="pc-occupancy__track" aria-hidden="true">
        <span className="pc-occupancy__fill" style={{ inlineSize: `${Math.round(occupancyShare(row) * 100)}%` }} />
      </div>
      <p className="pc-occupancy__notes pc-num">{notes.join(" · ")}</p>
    </div>
  );
}
