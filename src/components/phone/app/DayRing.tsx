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
  size: number;
  children?: ReactNode;
}

const HALOS = ["#7fa2ff", "#b7a8ff", "#f1a7d6"] as const;
const TRACK = "rgba(160,167,194,0.18)";

const point = (c: number, r: number, hour: number) => {
  const a = (hour / 24) * Math.PI * 2 - Math.PI / 2;
  return { x: c + r * Math.cos(a), y: c + r * Math.sin(a) };
};

function arc(c: number, r: number, from: number, to: number): string {
  const a = point(c, r, from);
  const b = point(c, r, to);
  const large = to - from > 12 ? 1 : 0;
  return `M${a.x} ${a.y}A${r} ${r} 0 ${large} 1 ${b.x} ${b.y}`;
}

/** The app's 24-hour care ring: midnight at the top, lit arc in the three halo colours, beads per care step. */
export default function DayRing({ litHours, beads, size, children }: DayRingProps) {
  const id = useId();
  const stroke = size * 0.05;
  const c = size / 2;
  const r = c - 14;
  const lit = Math.max(0.05, Math.min(litHours, 23.99));
  const third = lit / 3;
  const tip = point(c, r, lit);
  return (
    <div style={{ position: "relative", width: `calc(var(--u) * ${size})`, height: `calc(var(--u) * ${size})` }}>
      <svg width="100%" height="100%" viewBox={`0 0 ${size} ${size}`} fill="none">
        <circle cx={c} cy={c} r={r} stroke={TRACK} strokeWidth={stroke} />
        {HALOS.map((color, i) => (
          <path key={`${id}${i}`} d={arc(c, r, third * i, third * (i + 1))} stroke={color} strokeWidth={stroke} />
        ))}
        {beads.map((bead) => {
          const p = point(c, r, bead.hour);
          const fill = bead.status === "done" ? PERSON[(bead.slot ?? 2) % 4] : bead.status === "late" ? "#33290f" : "#14172b";
          const border = bead.status === "late" ? "#f2c14e" : bead.status === "done" ? "#14172b" : "#a0a7c2";
          return <circle key={bead.hour} cx={p.x} cy={p.y} r={8} fill={fill} stroke={border} strokeWidth={2.5} />;
        })}
        <circle cx={tip.x} cy={tip.y} r={6} fill="#fff" />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>{children}</div>
    </div>
  );
}
