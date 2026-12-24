import { useCallback, useEffect, useRef, type RefObject } from "react";

const EDGE = 24;
const SPEED = 10;
const FRAME_MS = 16;

/** While a block is held near the edge of the grid, the grid scrolls on its own (§13.11). `onPoint(null)` ends it. */
export function useEdgeScroll(ref: RefObject<HTMLElement | null>): (point: { x: number; y: number } | null) => void {
  const point = useRef<{ x: number; y: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearInterval(timer.current), []);
  return useCallback(
    (next) => {
      point.current = next;
      if (!next) {
        window.clearInterval(timer.current);
        timer.current = undefined;
        return;
      }
      timer.current ??= window.setInterval(() => {
        const box = ref.current?.getBoundingClientRect();
        const at = point.current;
        if (!box || !at) return;
        const push = (value: number, from: number, to: number) => (value < from + EDGE ? -SPEED : value > to - EDGE ? SPEED : 0);
        ref.current?.scrollBy(push(at.x, box.left, box.right), push(at.y, box.top, box.bottom));
      }, FRAME_MS);
    },
    [ref],
  );
}
