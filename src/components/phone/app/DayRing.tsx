import { useId, type ReactNode } from "react";
import { PERSON } from "./palette";

export interface RingBead {
  hour: number;
  /** done = lit by a person (slot), late = amber, pending = open dot. */
  status: "done" | "late" | "pending";
  slot?: number;
}

interface DayRingProps {
  /** Lit arc end in hours (0-24), tweened by the caller. */
  litHours: number;
  beads: readonly RingBead[];
  /** Diameter in app points (the app draws 150). */
  size?: number;
  children?: ReactNode;
}

const HALOS = ["#4f6beb", "#7a5cf0", "#d2559b"] as const;
const TRACK = "rgba(20,23,43,0.26)";
const BEAD_R = 8;
const TIP_R = 6;

const point = (c: number, r: number, hour: number) => {
  const a = (hour / 24) * Math.PI * 2 - Math.PI / 2;
  return { x: c + r * Math.cos(a), y: c + r * Math.sin(a) };
};

function arc(c: number, r: number, from: number, to: number): string {
  const a = point(c, r, from);
  const b = point(c, r, to);
  return `M${a.x} ${a.y}A${r} ${r} 0 ${to - from > 12 ? 1 : 0} 1 ${b.x} ${b.y}`;
}

function beadStyle(bead: RingBead): { fill: string; stroke: string } {
  if (bead.status === "late") return { fill: "#33290f", stroke: "#f2c14e" };
  if (bead.status === "done") return { fill: PERSON[(bead.slot ?? 2) % 4], stroke: "#12102a" };
  return { fill: "#ffffff", stroke: "#a0a7c2" };
}

/** The app's 24-hour care ring: midnight at the top, lit arc in three halo colours, one bead per care step. */
export default function DayRing({ litHours, beads, size = 150, children }: DayRingProps) {
  const id = useId();
  const stroke = size * 0.05;
  const c = size / 2;
  const r = c - Math.max(stroke / 2, BEAD_R + 4);
  const lit = Math.max(0.05, Math.min(litHours, 23.99));
  const third = lit / 3;
  const tip = point(c, r, lit);
  return (
    <div style={{ position: "relative", flex: "none", width: `calc(var(--u) * ${size})`, height: `calc(var(--u) * ${size})` }}>
      <svg width="100%" height="100%" viewBox={`0 0 ${size} ${size}`} fill="none">
        <circle cx={c} cy={c} r={r} stroke={TRACK} strokeWidth={stroke} />
        {HALOS.map((color, i) => (
          <path key={`${id}${i}`} d={arc(c, r, third * i, third * (i + 1))} stroke={color} strokeWidth={stroke} />
        ))}
        {beads.map((bead) => {
          const p = point(c, r, bead.hour);
          const { fill, stroke: border } = beadStyle(bead);
          return (
            <g key={bead.hour}>
              {bead.status === "late" ? <circle cx={p.x} cy={p.y} r={BEAD_R + 4} fill="rgba(242,193,78,0.25)" /> : null}
              <circle cx={p.x} cy={p.y} r={BEAD_R} fill={fill} stroke={border} strokeWidth={2.5} />
            </g>
          );
        })}
        <circle cx={tip.x} cy={tip.y} r={TIP_R + 4} fill="rgba(255,255,255,0.22)" />
        <circle cx={tip.x} cy={tip.y} r={TIP_R} fill="#fff" />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>{children}</div>
    </div>
  );
}
