import { useReducedMotion } from "motion/react";
import Lenis from "lenis";
import { useEffect } from "react";

/** Lenis smooth scroll on pointer devices; off for reduced motion and touch. */
export function useSmoothScroll(): void {
  const isReduced = useReducedMotion();
  useEffect(() => {
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    if (isReduced || isTouch) return undefined;
    const lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1 });
    let frame = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      frame = requestAnimationFrame(raf);
    };
    frame = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(frame);
      lenis.destroy();
    };
  }, [isReduced]);
}
