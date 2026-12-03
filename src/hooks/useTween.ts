import { animate, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

/**
 * Tweens from 0 to `target` while `isLive`; resets to 0 when no longer live.
 * Reduced motion: shows the target immediately while live.
 */
export function useTween(target: number, isLive: boolean, durationSec = 1.2, delaySec = 0): number {
  const isReduced = useReducedMotion();
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!isLive || isReduced) return undefined;
    const controls = animate(0, target, {
      duration: durationSec,
      delay: delaySec,
      ease: [0.2, 0, 0, 1],
      onUpdate: setValue,
    });
    return () => {
      controls.stop();
      setValue(0);
    };
  }, [target, isLive, durationSec, delaySec, isReduced]);

  if (isReduced) return isLive ? target : 0;
  return value;
}
