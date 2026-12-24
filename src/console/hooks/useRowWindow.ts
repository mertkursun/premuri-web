import { useEffect, useState, type RefObject } from "react";

/** Below this many rows everything is rendered: find-in-page and printing keep working. */
export const VIRTUAL_FROM = 80;
const OVERSCAN = 8;
const FALLBACK_HEIGHT = 720;

export interface RowWindow { start: number; end: number }

export function windowFor(scrollTop: number, height: number, count: number, rowHeight: number): RowWindow {
  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - OVERSCAN);
  const end = Math.min(count, Math.ceil((scrollTop + height) / rowHeight) + OVERSCAN);
  return { start: Math.min(start, end), end };
}

/** Fixed-height row windowing for the console's tables (56 px rows). `pinned` keeps the focused row in the DOM. */
export function useRowWindow(ref: RefObject<HTMLElement | null>, count: number, rowHeight: number, pinned: number): RowWindow {
  const [view, setView] = useState({ top: 0, height: FALLBACK_HEIGHT });
  const isVirtual = count > VIRTUAL_FROM;
  useEffect(() => {
    const element = ref.current;
    if (!element || !isVirtual) return undefined;
    const measure = () => setView({ top: element.scrollTop, height: element.clientHeight || FALLBACK_HEIGHT });
    measure();
    element.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      element.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [ref, isVirtual]);
  if (!isVirtual) return { start: 0, end: count };
  const range = windowFor(view.top, view.height, count, rowHeight);
  return pinned < 0 ? range : { start: Math.min(range.start, pinned), end: Math.max(range.end, pinned + 1) };
}
