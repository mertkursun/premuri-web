import { motion, useReducedMotion } from "motion/react";

const ARCS = [
  { d: "M29.13 9.9A15 15 0 0 1 35.49 33.64", color: "var(--halo-1)" },
  { d: "M26.6 38.77A15 15 0 0 1 9.9 29.13", color: "var(--halo-2)" },
  { d: "M9.9 18.87A15 15 0 0 1 18.87 9.9", color: "var(--halo-3)" },
] as const;

interface BrandRingProps {
  className?: string;
  /** Seconds before the first arc starts drawing (hero load orchestration). */
  delay?: number;
  dotColor?: string;
}

/** The logo ring, large: the three arcs draw in one after another, then the centre dot appears. */
export default function BrandRing({ className, delay = 0, dotColor = "var(--ink)" }: BrandRingProps) {
  const isReduced = useReducedMotion();
  return (
    <svg viewBox="0 0 48 48" fill="none" strokeWidth="0.75" strokeLinecap="round" className={className} aria-hidden="true">
      {ARCS.map((arc, i) => (
        <motion.path
          key={arc.d}
          d={arc.d}
          stroke={arc.color}
          initial={isReduced ? false : { pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.9, delay: delay + i * 0.45, ease: [0.2, 0, 0, 1] }}
        />
      ))}
      <motion.circle
        cx="24" cy="24" r="1.3" fill={dotColor}
        initial={isReduced ? false : { scale: 0 }}
        animate={{ scale: 1 }}
        style={{ transformOrigin: "24px 24px" }}
        transition={{ type: "spring", duration: 0.6, bounce: 0, delay: delay + 1.5 }}
      />
    </svg>
  );
}
