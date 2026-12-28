import { useTranslation } from "react-i18next";
import { freeCount, occupancyShare } from "../../lib/facility/bedMap";
import type { UnitOverview } from "../../types/facility";

/** More beds than this and the tiles stop reading as beds: the plain bar is drawn. */
const MAX_BED_TILES = 24;

type BedTile = "taken" | "held" | "free";

/** One tile per usable bed, from the counts alone: taken, held for someone who is away, free. */
function bedTiles(row: Pick<UnitOverview, "bedsUsable" | "bedsOccupied" | "bedsReserved">): BedTile[] {
  const held = Math.min(row.bedsReserved, row.bedsOccupied);
  const taken = Math.max(0, Math.min(row.bedsUsable, row.bedsOccupied) - held);
  const free = Math.max(0, row.bedsUsable - taken - held);
  return [...Array<BedTile>(taken).fill("taken"), ...Array<BedTile>(held).fill("held"), ...Array<BedTile>(free).fill("free")];
}

/**
 * Occupancy as words and a drawing: "30 / 32 yatak" and, below, who holds a bed from outside and how many are free.
 * The numbers are the message; the bar (or, on a unit card, one tile per bed) is decoration for the eye.
 */
export function OccupancyBar({ row, isCompact = false, shape = "bar" }: { row: Pick<UnitOverview, "bedsUsable" | "bedsOccupied" | "bedsReserved" | "bedsOutOfService">; isCompact?: boolean; shape?: "bar" | "tiles" }) {
  const { t } = useTranslation("console");
  const notes = [
    row.bedsReserved > 0 ? t("facility.occupancy.reserved", { count: row.bedsReserved }) : null,
    t("facility.occupancy.free", { count: freeCount(row) }),
    row.bedsOutOfService > 0 ? t("facility.occupancy.out", { count: row.bedsOutOfService }) : null,
  ].filter((note): note is string => note !== null);
  const hasTiles = shape === "tiles" && row.bedsUsable > 0 && row.bedsUsable <= MAX_BED_TILES;
  return (
    <div className={isCompact ? "pc-occupancy pc-occupancy--compact" : "pc-occupancy"}>
      <p className="pc-occupancy__count pc-num">{t("facility.occupancy.count", { occupied: row.bedsOccupied, usable: row.bedsUsable })}</p>
      {hasTiles ? (
        <div className="pc-bedtiles" aria-hidden="true">
          {bedTiles(row).map((state, index) => <i key={index} data-state={state} />)}
        </div>
      ) : (
        <div className="pc-occupancy__track" aria-hidden="true">
          <span className="pc-occupancy__fill" style={{ inlineSize: `${Math.round(occupancyShare(row) * 100)}%` }} />
        </div>
      )}
      <p className="pc-occupancy__notes pc-num">{notes.join(" · ")}</p>
    </div>
  );
}
