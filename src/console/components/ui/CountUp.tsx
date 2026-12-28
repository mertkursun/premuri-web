import { useEffect, useState } from "react";

const DURATION_MS = 900;

const prefersReducedMotion = (): boolean => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts from the last shown value up (or down) to `value`; with reduced motion the number is simply there. */
export function CountUp({ value, format }: { value: number; format?: (value: number) => string }) {
  const isStill = prefersReducedMotion() || typeof requestAnimationFrame !== "function";
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (isStill) return;
    let frame = 0;
    let start: number | null = null;
    let from: number | null = null;
    const step = (now: number) => {
      start ??= now;
      const progress = Math.min(1, (now - start) / DURATION_MS);
      const eased = 1 - (1 - progress) ** 3;
      setShown((current) => {
        from ??= current;
        return Math.round(from + (value - from) * eased);
      });
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, isStill]);
  const figure = isStill ? value : shown;
  return <span className="pc-num">{format ? format(figure) : figure}</span>;
}
