import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

interface CountUpProps {
  to: number;
  durationSec?: number;
}

/** Counts from 0 to `to` the first time it scrolls into view; reduced motion shows the final number. */
export default function CountUp({ to, durationSec = 1.4 }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.6 });
  const isReduced = useReducedMotion();
  useEffect(() => {
    const node = ref.current;
    if (!node || !isInView || isReduced) return undefined;
    const controls = animate(0, to, {
      duration: durationSec,
      ease: [0.2, 0, 0, 1],
      onUpdate: (v) => {
        node.textContent = String(Math.round(v));
      },
    });
    return () => controls.stop();
  }, [isInView, isReduced, to, durationSec]);
  return <span ref={ref} className="num">{isReduced ? to : 0}</span>;
}
