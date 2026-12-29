import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { labelled, ticks } from "./scale";

export interface TrendPoint {
  /** Under the axis. */
  label: string;
  /** Heading of the tooltip. */
  title: string;
  total: number;
  added: number;
}

interface TrendChartProps {
  points: readonly TrendPoint[];
  label: string;
  totalLabel: string;
  addedLabel: string;
}

const LEFT = 44;
const RIGHT = 16;
const TOTAL = { top: 28, height: 168 };
const ADDED = { top: 244, height: 64 };
const HEIGHT = 336;
const MAX_BAR = 24;
const FIRST_WIDTH = 720;

const number = new Intl.NumberFormat("tr-TR");

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(FIRST_WIDTH);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.round(entry?.contentRect.width ?? FIRST_WIDTH))));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** A column with a rounded top and a square foot. */
function column(x: number, width: number, top: number, bottom: number): string {
  const r = Math.min(4, width / 2, bottom - top);
  return `M${x},${bottom}V${top + r}Q${x},${top} ${x + r},${top}H${x + width - r}Q${x + width},${top} ${x + width},${top + r}V${bottom}Z`;
}

/** The running total (line) over what each period added (columns): two plots, one time axis, one tooltip. */
export function TrendChart({ points, label, totalLabel, addedLabel }: TrendChartProps) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const fade = useId();
  const last = points.length - 1;
  const slot = (width - LEFT - RIGHT) / points.length;
  const x = (i: number) => LEFT + slot * (i + 0.5);

  const totalTicks = ticks(Math.max(...points.map((p) => p.total)), 4);
  const addedTicks = ticks(Math.max(...points.map((p) => p.added)), 2);
  const scale = (plot: typeof TOTAL, axis: number[]) => (value: number) => plot.top + plot.height * (1 - value / (axis.at(-1) ?? 1));
  const yTotal = scale(TOTAL, totalTicks);
  const yAdded = scale(ADDED, addedTicks);
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${yTotal(p.total)}`).join("");
  const floor = TOTAL.top + TOTAL.height;
  const bar = Math.min(MAX_BAR, Math.max(2, slot - 2));
  const end = points[last];
  const shown = active === null ? undefined : points[active];

  const point = (event: PointerEvent<SVGSVGElement>) => {
    const at = event.clientX - event.currentTarget.getBoundingClientRect().left;
    setActive(Math.min(last, Math.max(0, Math.floor((at - LEFT) / slot))));
  };
  const key = (event: KeyboardEvent) => {
    const from = active ?? last;
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[event.key];
    if (event.key === "Escape") setActive(null);
    if (next === undefined) return;
    event.preventDefault();
    setActive(Math.min(last, Math.max(0, next)));
  };

  return (
    <div ref={ref} className="pc-trend" role="group" aria-label={label} tabIndex={0} onKeyDown={key}
      onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) setActive(last); }} onBlur={() => setActive(null)}>
      <svg width={width} height={HEIGHT} aria-hidden="true" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setActive(null)}>
        <defs>
          <linearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--pc-trend)" stopOpacity="0.22" />
            <stop offset="1" stopColor="var(--pc-trend)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <text className="pc-trend__name" x={0} y={12}>{totalLabel}</text>
        <text className="pc-trend__name" x={0} y={ADDED.top - 20}>{addedLabel}</text>
        {[[totalTicks, yTotal] as const, [addedTicks, yAdded] as const].map(([axis, y], plot) => axis.map((value) => (
          <g key={`${plot}-${value}`}>
            <line className="pc-trend__grid" x1={LEFT} x2={width - RIGHT} y1={y(value)} y2={y(value)} />
            <text className="pc-trend__tick" x={LEFT - 8} y={y(value)} dy="0.32em" textAnchor="end">{number.format(value)}</text>
          </g>
        )))}
        <path d={`${line}L${x(last)},${floor}L${x(0)},${floor}Z`} fill={`url(#${fade})`} />
        {points.map((p, i) => p.added > 0 ? (
          <path key={i} className="pc-trend__bar" data-dim={active !== null && active !== i ? "" : undefined}
            d={column(x(i) - bar / 2, bar, yAdded(p.added), ADDED.top + ADDED.height)} />
        ) : null)}
        {active === null ? null : <line className="pc-trend__cross" x1={x(active)} x2={x(active)} y1={TOTAL.top} y2={ADDED.top + ADDED.height} />}
        <path className="pc-trend__line" d={line} />
        {end && active === null ? (
          <>
            <circle className="pc-trend__dot" cx={x(last)} cy={yTotal(end.total)} r={5} />
            <text className="pc-trend__end" x={x(last) + 4} y={yTotal(end.total) - 12} textAnchor="end">{number.format(end.total)}</text>
          </>
        ) : null}
        {shown && active !== null ? <circle className="pc-trend__dot" cx={x(active)} cy={yTotal(shown.total)} r={5} /> : null}
        {labelled(points.length, width - LEFT - RIGHT).map((i) => (
          <text key={i} className="pc-trend__tick" x={x(i)} y={HEIGHT - 6} textAnchor="middle">{points[i]?.label}</text>
        ))}
      </svg>
      <div className="pc-trend__tip" role="status" hidden={!shown}
        style={active === null ? undefined : x(active) > width / 2 ? { right: width - x(active) + 12 } : { left: x(active) + 12 }}>
        {shown ? (
          <>
            <span>{shown.title}</span>
            <span><b className="pc-num">{number.format(shown.total)}</b> {totalLabel}</span>
            <span><b className="pc-num">{shown.added > 0 ? "+" : ""}{number.format(shown.added)}</b> {addedLabel}</span>
          </>
        ) : null}
      </div>
    </div>
  );
}
