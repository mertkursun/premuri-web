import { useTranslation } from "react-i18next";
import { freeCount } from "../../lib/facility/bedMap";
import type { UnitOverview } from "../../types/facility";
import { Ring } from "../ui/Ring";

const RING_SIZE = 200;
const RING_STROKE = 12;

type OccupancyRow = Pick<UnitOverview, "bedsUsable" | "bedsOccupied" | "bedsReserved" | "bedsOutOfService">;

/**
 * Occupancy of the whole facility as a ring (DESIGN-CONSOLE-REFRESH §2.2): the same numbers the bar carried. The
 * sentence "5 / 8 yatak dolu" stays as text; the ring and the big figures only repeat it for the eye.
 */
export function OccupancyRing({ row }: { row: OccupancyRow }) {
  const { t } = useTranslation("console");
  const facts = [
    { id: "free", count: freeCount(row) },
    { id: "reserved", count: row.bedsReserved },
    { id: "out", count: row.bedsOutOfService },
  ] as const;
  return (
    <div className="pc-occring">
      <div className="pc-occring__ring">
        <Ring value={row.bedsOccupied} total={row.bedsUsable} size={RING_SIZE} stroke={RING_STROKE} />
        <p className="pc-occring__center" aria-hidden="true">
          <span className="pc-figure pc-num">
            {row.bedsOccupied} <small>/ {row.bedsUsable}</small>
          </span>
          <span className="pc-caption">{t("facility.occupancy.ringCaption")}</span>
        </p>
      </div>
      <p className="pc-sr pc-num">{t("facility.occupancy.count", { occupied: row.bedsOccupied, usable: row.bedsUsable })}</p>
      <dl className="pc-occring__facts">
        {facts.map((fact) => (
          <div key={fact.id} className="pc-fact">
            <dt>{t(`facility.occupancy.label.${fact.id}`)}</dt>
            <dd className="pc-num">{fact.count}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
