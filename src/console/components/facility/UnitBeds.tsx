import type { KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { stepInGrid, type UnitView } from "../../lib/facility/bedMap";
import type { Resident, UnitOverview } from "../../types/facility";
import { BedCell } from "./BedCell";
import { OccupancyBar } from "./OccupancyBar";

interface UnitBedsProps {
  view: UnitView;
  overview: UnitOverview | null;
  onMove?: (resident: Resident) => void;
  admitHref?: (bedId: string) => string;
}

/**
 * The rooms and beds of one unit. Every control is a native button or link in reading order; on top of that the arrow
 * keys walk the unit's controls and Home / End jump to its first and last (a shortcut, not the only way).
 */
export function UnitBeds({ view, overview, onMove, admitHref }: UnitBedsProps) {
  const { t } = useTranslation("console");
  const walk = (event: KeyboardEvent<HTMLElement>) => {
    const stops = [...event.currentTarget.querySelectorAll<HTMLElement>("button, a[href]")];
    const at = stops.indexOf(document.activeElement as HTMLElement);
    if (at === -1) return;
    const next = stepInGrid(at, event.key, stops.length, 1);
    if (next === at) return;
    event.preventDefault();
    stops[next]?.focus();
  };
  const titleId = `pc-unit-${view.unit.id}`;
  return (
    <section className="pc-card pc-unitbeds" aria-labelledby={titleId} onKeyDown={walk}>
      <header className="pc-unitbeds__head">
        <h2 id={titleId} className="pc-subtitle">{view.unit.name}</h2>
        {overview ? <OccupancyBar row={overview} isCompact /> : null}
      </header>
      {view.rooms.length === 0 ? (
        <p className="pc-caption">{t("facility.beds.noRooms")}</p>
      ) : (
        <ul className="pc-rooms">
          {view.rooms.map(({ room, beds }) => (
            <li key={room.id} className="pc-room">
              <h3 className="pc-room__title">
                {t("facility.beds.room", { name: room.name })} <span className="pc-cell-muted pc-num">{t("facility.beds.bedCount", { count: beds.length })}</span>
              </h3>
              {beds.length === 0 ? (
                <p className="pc-caption">{t("facility.beds.noBeds")}</p>
              ) : (
                <ul className="pc-room__beds">
                  {beds.map((bed) => (
                    <BedCell key={bed.bed.id} roomName={room.name} view={bed} onMove={onMove && bed.resident ? () => onMove(bed.resident as Resident) : undefined} admitHref={admitHref?.(bed.bed.id)} />
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
