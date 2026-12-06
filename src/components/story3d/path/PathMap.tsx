import StaticMap from "../StaticMap";
import { STONE_COLOR } from "../scene/palette";
import { toPlane } from "../scene/view";
import { PATH_KEY } from "./moments";
import type { PathStop } from "./pathStops";
import { PATH_BOUNDS, STONES } from "./stones";
import "./path.css";

const PAD = 1;
/** Week the lamp stands on per camera key (the opening, then the four stops). */
const WEEK_OF: readonly number[] = [1, 12, 20, 38, 40];
const RADIUS = { stone: 0.3, checkup: 0.46, squash: 0.62 } as const;

/** Flat drawing of the path for the plain page (reduced motion, no WebGL): the map with the stones, lit up to the stop's week. */
interface PathMapProps {
  stop: PathStop | null;
  /** Overrides the framing, e.g. to match the 3D camera of the opening. */
  viewBox?: string;
  className?: string;
}

export default function PathMap({ stop, viewBox: given, className = "" }: PathMapProps) {
  const key = stop ? PATH_KEY[stop.id] : 0;
  const bounds = PATH_BOUNDS[key];
  const viewBox = [bounds.minX - PAD, -bounds.maxY - PAD, bounds.maxX - bounds.minX + PAD * 2, bounds.maxY - bounds.minY + PAD * 2].map((n) => n.toFixed(2)).join(" ");
  return (
    <StaticMap stop={null} isBare viewBox={given ?? viewBox} className={`pathmap ${className}`}>
      {STONES.map(({ week, at, isCheckup }) => {
        const [x, y] = toPlane(at);
        const radius = isCheckup ? RADIUS.checkup : RADIUS.stone;
        return <ellipse key={week} fill={STONE_COLOR} cx={x} cy={-y} rx={radius} ry={radius * RADIUS.squash} className={week <= WEEK_OF[key] ? "pathmap__stone is-lit" : "pathmap__stone"} data-checkup={isCheckup} />;
      })}
    </StaticMap>
  );
}
