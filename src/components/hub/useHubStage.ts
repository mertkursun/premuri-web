import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import type { Size } from "../story3d/scene/rig";
import { fly, isFlying, onFlight, viewAt } from "./flight";
import { HAZE_DEPTH, viewBoxOf, type HubView, type Spot } from "./world";

type Layers = readonly RefObject<SVGSVGElement | null>[];

/** Size of a map stage, kept up to date. */
export function useStageSize(stage: RefObject<HTMLElement | null>): Size | null {
  const [size, setSize] = useState<Size | null>(null);
  useEffect(() => {
    const node = stage.current;
    if (!node) return undefined;
    const measure = () => setSize({ width: node.clientWidth, height: node.clientHeight });
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    measure();
    return () => observer.disconnect();
  }, [stage]);
  return size;
}

/** Puts the flat layers of a stage (the drawing, the highlight overlay) and its haze line on a camera view. */
export function showView(node: HTMLElement, layers: Layers, view: HubView, size: Size): void {
  const box = viewBoxOf(view, size);
  layers.forEach((layer) => layer.current?.setAttribute("viewBox", box));
  node.style.setProperty("--hub-haze", `${(view.haze * 100).toFixed(2)}%`);
  node.style.setProperty("--hub-haze-end", `${((view.haze + HAZE_DEPTH) * 100).toFixed(2)}%`);
}

/**
 * Keeps the flat layers of the hub's stage on the hub camera: every frame of a flight, and once when the stage is resized.
 * Returns the stage size and whether a flight is under way.
 */
export function useHubStage(
  stage: RefObject<HTMLElement | null>,
  layers: Layers,
  /** Where the camera is when the stage appears, and where it then goes. */
  start: { from: Spot; to: Spot; duration: number },
): { size: Size | null; isMoving: boolean } {
  const size = useStageSize(stage);
  const [isMoving, setIsMoving] = useState(start.duration > 0);
  const { from, to, duration } = start;
  useLayoutEffect(() => fly(from, to, duration), [from, to, duration]);
  useLayoutEffect(() => {
    const node = stage.current;
    if (!node || !size || size.width === 0) return undefined;
    let handle = 0;
    const apply = (now: number): void => {
      showView(node, layers, viewAt(size, now), size);
      const moving = isFlying(now);
      setIsMoving(moving);
      handle = moving ? requestAnimationFrame(apply) : 0;
    };
    const restart = (): void => {
      cancelAnimationFrame(handle);
      apply(performance.now());
    };
    restart();
    const stop = onFlight(restart);
    return () => {
      stop();
      cancelAnimationFrame(handle);
    };
    /* `layers` is a fresh array of stable refs on every render. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, size]);
  return { size, isMoving };
}
