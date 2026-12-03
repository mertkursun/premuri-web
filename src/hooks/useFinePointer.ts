import { useReducedMotion } from "motion/react";
import { useMedia } from "./useMedia";

/** True only for a hover-capable mouse/trackpad with motion allowed: gate for every pointer effect. */
export function useFinePointer(): boolean {
  const isReduced = useReducedMotion();
  const isFine = useMedia("(hover: hover) and (pointer: fine)");
  return isFine && !isReduced;
}
