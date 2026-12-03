import { useMotionValueEvent, type MotionValue } from "motion/react";
import { useCallback, useEffect, type RefObject } from "react";

const MAX_TURN = 17;
const MAX_SHRINK = 0.1;
const EDGE = 1.3;

/**
 * Depth for the pinned gallery: phones turn toward the centre of the screen and shrink as they leave it.
 * Writes transforms straight to the elements (no React renders) while the track pans.
 */
export function useGalleryDepth(track: RefObject<HTMLElement | null>, x: MotionValue<number>, isActive: boolean): void {
  const paint = useCallback(() => {
    const node = track.current;
    if (!node) return;
    const half = window.innerWidth / 2;
    const shift = x.get();
    node.querySelectorAll<HTMLElement>(".gal__item").forEach((el) => {
      const d = Math.max(-EDGE, Math.min(EDGE, (el.offsetLeft + el.offsetWidth / 2 + shift - half) / half));
      el.style.transform = `perspective(1100px) rotateY(${(-d * MAX_TURN).toFixed(2)}deg) scale(${(1 - Math.abs(d) * MAX_SHRINK).toFixed(3)})`;
    });
  }, [track, x]);

  useMotionValueEvent(x, "change", () => {
    if (isActive) paint();
  });
  useEffect(() => {
    const node = track.current;
    if (!isActive || !node) return undefined;
    paint();
    window.addEventListener("resize", paint);
    return () => {
      window.removeEventListener("resize", paint);
      node.querySelectorAll<HTMLElement>(".gal__item").forEach((el) => el.style.removeProperty("transform"));
    };
  }, [isActive, track, paint]);
}
