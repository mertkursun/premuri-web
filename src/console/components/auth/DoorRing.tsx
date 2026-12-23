import { motion, useReducedMotion } from "motion/react";
import { DUR, EASE_IN_OUT, EASE_OUT, STAGGER } from "../../motion";
import { ARCS } from "./format";

/* Seven lights on the outer orbit: the seven tiles of the duty strip (DESIGN-CONSOLE §8.1). */
const LIGHTS = Array.from({ length: 7 }, (_, index) => {
  const angle = (index / 7) * Math.PI * 2 - Math.PI / 2;
  return { x: 24 + Math.cos(angle) * 28.5, y: 24 + Math.sin(angle) * 28.5, tone: (index % 3) + 1 };
});
const ORBITS = [21.75, 28.5] as const;
const DRAW_DONE_S = 1.5;

/** The door's ring: arcs draw in (§13.13), then the group breathes while `isBreathing`. Decorative only. */
export function DoorRing({ isBreathing }: { isBreathing: boolean }) {
  const isReduced = useReducedMotion() ?? false;
  const drawn = { pathLength: 1, opacity: 1 };
  const breath = isBreathing
    ? { scale: [1, 1.035, 1], transition: { duration: DUR.breath, ease: EASE_IN_OUT, repeat: Infinity, delay: DRAW_DONE_S } }
    : { scale: 1, transition: { duration: DUR.base, ease: EASE_OUT } };
  const glow = isBreathing
    ? { opacity: [0.28, 0.5, 0.28], transition: { duration: DUR.breath, ease: EASE_IN_OUT, repeat: Infinity, delay: DRAW_DONE_S } }
    : { opacity: 0.28 };

  return (
    <svg className="pc-door__ring" viewBox="-12 -12 72 72" aria-hidden="true" focusable="false">
      <motion.g initial={isReduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6, duration: DUR.base }}>
        {ORBITS.map((r) => (
          <circle key={r} cx="24" cy="24" r={r} className="pc-door__orbit" />
        ))}
        {LIGHTS.map((light, index) => (
          <motion.circle
            key={`${light.x}-${light.y}`}
            cx={light.x}
            cy={light.y}
            r="0.4"
            className={`pc-door__light pc-door__light--${light.tone}`}
            initial={isReduced ? false : { opacity: 0 }}
            animate={{ opacity: 0.55 }}
            transition={{ delay: 0.9 + index * STAGGER.door, duration: DUR.base }}
          />
        ))}
      </motion.g>
      <motion.g style={{ transformOrigin: "24px 24px" }} animate={breath}>
        <motion.g className="pc-door__glow" animate={glow} fill="none" strokeWidth={6} strokeLinecap="round">
          {ARCS.map((d, index) => (
            <path key={d} d={d} className={`pc-arc pc-arc--${index + 1}`} />
          ))}
        </motion.g>
        <g fill="none" strokeWidth={6} strokeLinecap="round">
          {ARCS.map((d, index) => (
            <motion.path
              key={d}
              d={d}
              className={`pc-arc pc-arc--${index + 1}`}
              initial={isReduced ? false : { pathLength: 0, opacity: 0 }}
              animate={drawn}
              transition={{ pathLength: { duration: DUR.draw, ease: EASE_OUT, delay: index * STAGGER.arc }, opacity: { duration: 0.01, delay: index * STAGGER.arc } }}
            />
          ))}
        </g>
        <motion.circle
          cx="24"
          cy="24"
          r="5"
          className="pc-door__dot"
          style={{ transformOrigin: "24px 24px" }}
          initial={isReduced ? false : { opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.6, duration: DUR.enter, ease: EASE_OUT }}
        />
      </motion.g>
    </svg>
  );
}
