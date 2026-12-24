import { motion } from "motion/react";
import { DUR, EASE_OUT } from "../../motion";

interface RingProps { value: number; total: number; size: number; stroke: number; className?: string }

/** The day ring: a plain ratio, always repeated as text beside it (§13.12). */
export function Ring({ value, total, size, stroke, className }: RingProps) {
  const radius = (size - stroke) / 2;
  const ratio = total > 0 ? Math.min(1, value / total) : 0;
  const circle = { cx: size / 2, cy: size / 2, r: radius, fill: "none", strokeWidth: stroke };
  return (
    <svg className={className ? `pc-ring ${className}` : "pc-ring"} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle className="pc-ring__track" {...circle} />
      {ratio > 0 ? (
        <motion.circle className="pc-ring__value" {...circle} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: ratio }} transition={{ duration: DUR.ring, ease: EASE_OUT }} />
      ) : null}
    </svg>
  );
}
