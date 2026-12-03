import { useEffect } from "react";
import { useFinePointer } from "./useFinePointer";

const MAGNET_REACH = 56;
const MAGNET_PULL = 0.32;
const MAGNET_MAX = 10;

function paintSpotlight(target: Element | null, x: number, y: number): void {
  const spot = target?.closest<HTMLElement>("[data-spot]");
  if (!spot) return;
  const rect = spot.getBoundingClientRect();
  spot.style.setProperty("--mx", `${x - rect.left}px`);
  spot.style.setProperty("--my", `${y - rect.top}px`);
}

function pullMagnets(x: number, y: number): void {
  document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = x - cx;
    const dy = y - cy;
    const isNear = Math.abs(dx) < rect.width / 2 + MAGNET_REACH && Math.abs(dy) < rect.height / 2 + MAGNET_REACH;
    const clamp = (v: number) => Math.max(-MAGNET_MAX, Math.min(MAGNET_MAX, v * MAGNET_PULL));
    el.style.translate = isNear ? `${clamp(dx)}px ${clamp(dy)}px` : "0 0";
  });
}

/**
 * One delegated pointer listener for the whole page (fine pointers only):
 * `[data-spot]` gets --mx/--my for the spotlight border, `[data-magnetic]` leans toward the cursor.
 */
export function usePointerFx(): void {
  const isEnabled = useFinePointer();
  useEffect(() => {
    if (!isEnabled) return undefined;
    let frame = 0;
    let last: PointerEvent | null = null;
    const flush = () => {
      frame = 0;
      if (!last) return;
      paintSpotlight(last.target as Element | null, last.clientX, last.clientY);
      pullMagnets(last.clientX, last.clientY);
    };
    const onMove = (event: PointerEvent) => {
      last = event;
      if (!frame) frame = requestAnimationFrame(flush);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [isEnabled]);
}
