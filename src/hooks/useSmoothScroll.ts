import { useReducedMotion } from "motion/react";
import Lenis from "lenis";
import { useEffect } from "react";

let active: Lenis | null = null;
/** Puts the page at its top at once, also when a smooth scroll is still gliding (it would otherwise carry on to its old target). */
export function jumpToTop(): void {
  active?.scrollTo(0, { immediate: true, force: true });
  window.scrollTo(0, 0);
}

/** Glides the page to `top`: through Lenis when it runs (a native smooth scroll would fight it), natively otherwise. */
export function scrollPageTo(top: number, isInstant: boolean): void {
  if (active) return void active.scrollTo(top, { immediate: isInstant, force: true });
  window.scrollTo({ top, behavior: isInstant ? "auto" : "smooth" });
}

/** Lenis smooth scroll on pointer devices; off for reduced motion and touch. */
export function useSmoothScroll(): void {
  const isReduced = useReducedMotion();
  useEffect(() => {
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    if (isReduced || isTouch) return undefined;
    const lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1 });
    active = lenis;
    let frame = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      frame = requestAnimationFrame(raf);
    };
    frame = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(frame);
      active = null;
      lenis.destroy();
    };
  }, [isReduced]);
}
