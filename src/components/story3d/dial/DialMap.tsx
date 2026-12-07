import { useTranslation } from "react-i18next";
import { toPlane, type Bounds } from "../scene/view";
import { DIAL_KEY, DIAL_SKY, type DialMoment } from "./stops";
import {
  CYCLE, DIAL, DIAL_BOUNDS, DIAL_SQUASH, FERTILE, HISTORY as HISTORY_AT, around, cycleDay, cycleLit, cycleNumeral, cycleRange, cyclesKept,
  isPeriodDay, onDial, restPos,
} from "./world";
import "./DialMap.css";

/** Flat SVG drawing of the cycle dial, framed per stop as the 3D camera frames it: the static story, the WebGL placeholder and the home card. */

const VIEW_PAD = 0.2;
const [CX, CY] = toPlane(onDial(0, 0));
const viewOf = (bounds: Bounds): string =>
  [bounds.minX - VIEW_PAD, -bounds.maxY - VIEW_PAD, bounds.maxX - bounds.minX + VIEW_PAD * 2, bounds.maxY - bounds.minY + VIEW_PAD * 2].map((n) => n.toFixed(2)).join(" ");
const spot = (share: number, radius: number): string => { const [x, y] = around(share, radius); return `${x.toFixed(3)} ${(-y).toFixed(3)}`; };
/** Arc from one share of the turn to another, clockwise from the top. */
const arc = (from: number, to: number, radius: number = DIAL.track): string =>
  `M${spot(from, radius)} A${radius} ${radius} 0 ${to - from > 0.5 ? 1 : 0} 1 ${spot(to, radius)}`;
/** Colour of the lit arc at a share of its length: the brand colours the app's rings run through. */
const tint = (share: number, stops: number): string => {
  const at = share * (stops - 1);
  const index = Math.min(stops - 2, Math.floor(at));
  return `color-mix(in oklab, var(--halo-${index + 2}) ${Math.round((at - index) * 100)}%, var(--halo-${index + 1}))`;
};
const HISTORY = [0, 1, 2] as const;

interface DialMapProps {
  /** The stop to draw; null draws the opening. */
  stop: Pick<DialMoment, "id"> | null;
  /** Overrides the framing, e.g. to match the 3D camera pixel for pixel. */
  viewBox?: string;
  className?: string;
}
const STOPS = 3;

export default function DialMap({ stop, viewBox, className = "" }: DialMapProps) {
  const { t } = useTranslation("areas");
  const key = stop ? DIAL_KEY[stop.id] : 0;
  const pos = restPos(key);
  const count = CYCLE.days;
  const lit = cycleLit(pos);
  const range = cycleRange(pos);
  const isWide = isPeriodDay(cycleDay(pos));
  const [mx, my] = around(lit, DIAL.track);
  const gap = 0.07 / count;
  return (
    <svg className={`dialmap ${className}`} viewBox={viewBox ?? viewOf(DIAL_BOUNDS[key])} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect x="-60" y="-60" width="120" height="120" fill={DIAL_SKY[key]} />
      <g transform={`translate(${CX.toFixed(3)} ${(-CY).toFixed(3)}) scale(1 ${DIAL_SQUASH.toFixed(4)})`}>
        {HISTORY.filter((index) => cyclesKept(pos) > index + 0.5).map((index) => (
          <circle key={index} r={HISTORY_AT.first + index * HISTORY_AT.step} className="dialmap__history" stroke={`var(--halo-${index + 1})`} />
        ))}
        <circle r={DIAL.plate} className="dialmap__plate" />
        {Array.from({ length: count }, (_, index) => {
          const fill = Math.min(1, Math.max(0, lit * count - index));
          return (
            <path key={index} d={arc(index / count + gap, (index + 1) / count - gap)} className="dialmap__segment"
              strokeWidth={DIAL.band * (isWide && index < CYCLE.periodDays && fill > 0 ? 1.38 : 1)}
              style={fill > 0.5 ? { stroke: tint(index / (count - 1), STOPS) } : undefined} />
          );
        })}
        <path d={arc(-range, range)} className="dialmap__estimate" />
        {stop?.id === "mode" ? <path d={arc(FERTILE.from, FERTILE.to, FERTILE.radius)} className="dialmap__fertile" /> : null}
        {CYCLE.labels.map((day) => {
          const [x, y] = around((day - 0.5) / count, DIAL.labels);
          return <text key={day} x={x} y={-y} className="dialmap__label">{day}</text>;
        })}
        <circle r={DIAL.well} className="dialmap__well" />
        <text y={0.3} className="dialmap__numeral">{cycleNumeral(pos)}</text>
        <text y={0.92} className="dialmap__unit">{t("dial.days")}</text>
        <circle cx={mx} cy={-my} r={0.17} className="dialmap__marker" stroke={tint(lit, STOPS)} />
      </g>
    </svg>
  );
}
