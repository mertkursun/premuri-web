import { useMotionValue, useSpring, useTransform } from "motion/react";
import { useEffect, type RefObject } from "react";
import { useFinePointer } from "./useFinePointer";

const SPRING = { stiffness: 90, damping: 18, mass: 0.6 };
const TILT_X = 7;
const TILT_Y = 11;

/**
 * Pointer parallax for the hero: a soft halo that trails the cursor, a 3D phone tilt and a ring drift.
 * Values stay at rest on touch / reduced motion.
 */
export function useHeroPointer(section: RefObject<HTMLElement | null>) {
  const isEnabled = useFinePointer();
  const nx = useMotionValue(0);
  const ny = useMotionValue(0);
  const px = useMotionValue(-400);
  const py = useMotionValue(-400);
  const sx = useSpring(nx, SPRING);
  const sy = useSpring(ny, SPRING);
  const haloX = useSpring(px, { stiffness: 60, damping: 20, mass: 0.8 });
  const haloY = useSpring(py, { stiffness: 60, damping: 20, mass: 0.8 });
  const rotateY = useTransform(sx, (v) => v * TILT_Y);
  const rotateX = useTransform(sy, (v) => -v * TILT_X);
  const ringX = useTransform(sx, (v) => v * -18);
  const ringY = useTransform(sy, (v) => v * -14);

  useEffect(() => {
    const node = section.current;
    if (!node || !isEnabled) return undefined;
    const onMove = (event: PointerEvent) => {
      const rect = node.getBoundingClientRect();
      px.set(event.clientX - rect.left - 180);
      py.set(event.clientY - rect.top - 180);
      nx.set((event.clientX - rect.left) / rect.width * 2 - 1);
      ny.set((event.clientY - rect.top) / rect.height * 2 - 1);
    };
    const onLeave = () => {
      nx.set(0);
      ny.set(0);
    };
    node.addEventListener("pointermove", onMove, { passive: true });
    node.addEventListener("pointerleave", onLeave);
    return () => {
      node.removeEventListener("pointermove", onMove);
      node.removeEventListener("pointerleave", onLeave);
    };
  }, [section, isEnabled, nx, ny, px, py]);

  return { rotateX, rotateY, ringX, ringY, haloX, haloY, isEnabled };
}
