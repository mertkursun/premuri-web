import { useReducedMotion } from "motion/react";
import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "pc.doorMotion";

function readPaused(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "paused";
  } catch {
    return false;
  }
}

/**
 * The login door's breathing loop (DESIGN-CONSOLE §8.1, §13.13): stopped by the user (remembered), by a hidden tab and by
 * reduced motion. A loop longer than 5 seconds needs a visible pause control (WCAG 2.2.2); with reduced motion there is
 * no loop and therefore no control.
 */
export function useDoorMotion(): { isBreathing: boolean; isPaused: boolean; canPause: boolean; togglePaused: () => void } {
  const isReduced = useReducedMotion() ?? false;
  const [isPaused, setIsPaused] = useState(readPaused);
  const [isHidden, setIsHidden] = useState(() => document.hidden);

  useEffect(() => {
    const onVisibility = () => setIsHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const togglePaused = useCallback(() => {
    setIsPaused((was) => {
      const next = !was;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "paused" : "running");
      } catch {
        /* Lasts for this page only. */
      }
      return next;
    });
  }, []);

  return { isBreathing: !isReduced && !isPaused && !isHidden, isPaused, canPause: !isReduced, togglePaused };
}
