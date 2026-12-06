import { useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import type { RefObject } from "react";

/**
 * The home sections' one scroll-reveal system (see docs/MOTION.md). What enters does so by the CSS tokens `--reveal-distance`,
 * `--reveal-duration` and `--reveal-stagger` (tokens.css); the numbers here are for what is tied to the scroll itself.
 */
export const REVEAL = {
  /** Share of an element that must be in view before it enters. */
  amount: 0.25,
  /** How far a scroll-linked element drifts against the page over its pass through the viewport (px, each way). */
  drift: 26,
} as const;

/** A slight drift tied to the scroll: the element moves `distance` px against the page while it crosses the viewport. Still with reduced motion. */
export function useDrift(target: RefObject<HTMLElement | null>, distance: number = REVEAL.drift): MotionValue<number> {
  const isReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target, offset: ["start end", "end start"] });
  return useTransform(scrollYProgress, [0, 1], isReduced ? [0, 0] : [distance, -distance]);
}

/** Progress (0..1) of an element's pass from entering at the bottom to resting in the middle: for lines that draw with the scroll. */
export function usePass(target: RefObject<HTMLElement | null>): MotionValue<number> {
  const isReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target, offset: ["start 0.85", "end 0.6"] });
  return useTransform(scrollYProgress, (value) => (isReduced ? 1 : value));
}
