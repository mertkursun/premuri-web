import { motion, useTransform, type MotionValue } from "motion/react";
import { STEPS } from "./steps";

const C = 200;
const R = 168;
const TRACK = 15;
const HALOS = ["#7fa2ff", "#b7a8ff", "#f1a7d6"] as const;
const PERSON = ["#86d4ee", "#b7a8ff", "#f1a7d6", "#7fa2ff"] as const;
const LABEL_HOURS = [0, 6, 12, 18] as const;

const pt = (r: number, hour: number) => {
  const a = (hour / 24) * Math.PI * 2 - Math.PI / 2;
  return { x: C + r * Math.cos(a), y: C + r * Math.sin(a) };
};

function arc(from: number, to: number): string {
  const a = pt(R, from);
  const b = pt(R, Math.max(to, from + 0.001));
  return `M${a.x} ${a.y}A${R} ${R} 0 ${to - from > 12 ? 1 : 0} 1 ${b.x} ${b.y}`;
}

function Bead({ hour, at, color }: { hour: MotionValue<number>; at: number; color: string }) {
  const p = pt(R, at);
  const fill = useTransform(hour, [at - 0.1, at], ["#0a0d20", color]);
  return <motion.circle cx={p.x} cy={p.y} r={11} strokeWidth={3} stroke="#a0a7c2" style={{ fill }} />;
}

/** The 24-hour dial (the app's day ring): a watch face the scroll winds forward. */
export default function Dial({ hour }: { hour: MotionValue<number> }) {
  const third = useTransform(hour, (h) => Math.max(h, 0.1) / 3);
  const d0 = useTransform(third, (t) => arc(0, t));
  const d1 = useTransform(third, (t) => arc(t, t * 2));
  const d2 = useTransform(third, (t) => arc(t * 2, t * 3));
  const tipX = useTransform(hour, (h) => pt(R, h).x);
  const tipY = useTransform(hour, (h) => pt(R, h).y);
  return (
    <svg viewBox="0 0 400 400" className="dial" aria-hidden="true">
      <circle cx={C} cy={C} r={198} fill="rgba(8,11,26,0.84)" stroke="rgba(255,255,255,0.14)" />
      <circle cx={C} cy={C} r={R} fill="none" stroke="rgba(160,167,194,0.2)" strokeWidth={TRACK} />
      {Array.from({ length: 24 }, (_, i) => {
        const a = pt(R - 24, i);
        const b = pt(R - (i % 6 === 0 ? 36 : 30), i);
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="rgba(255,255,255,0.25)" strokeWidth={i % 6 === 0 ? 2.4 : 1.4} strokeLinecap="round" />;
      })}
      {LABEL_HOURS.map((h) => {
        const p = pt(R - 56, h);
        return <text key={h} x={p.x} y={p.y} fill="#a9b0cc" fontSize="16" textAnchor="middle" dominantBaseline="central" fontFamily="Inter">{String(h).padStart(2, "0")}</text>;
      })}
      {[d0, d1, d2].map((d, i) => (
        <motion.path key={i} d={d} fill="none" stroke={HALOS[i]} strokeWidth={TRACK} />
      ))}
      {STEPS.map((step, i) => <Bead key={step.id} hour={hour} at={step.hour} color={PERSON[i]} />)}
      <motion.circle r={8} fill="#ffc46b" style={{ cx: tipX, cy: tipY }} />
      <motion.circle r={16} fill="rgba(255,196,107,0.22)" style={{ cx: tipX, cy: tipY }} />
    </svg>
  );
}
