import { useCallback, useEffect, useRef, useState } from "react";
import type { AreaId } from "../../config/areas";
import { closeStory } from "../../router/history";
import { fly } from "../hub/flight";
import { markSeen, setCameFrom } from "../hub/session";
import { flow } from "../hub/worldFlow";
import { emergence } from "../story3d/scene/worldState";

/**
 * Scroll shares of a story's last section (its tail). An interior story first goes back into its house on the map (to `fadeEnd`);
 * then the camera pulls back to the hub's frame (reached at `pullEnd`) and holds it; past `leaveAt` the page is the hub again.
 */
export const TAIL = { fadeEnd: 0.44, pullEnd: 0.86, leaveAt: 0.985 } as const;

/** The story was watched to its end: it is marked seen, the camera is the hub's again, and the page steps back to the hub. */
export function finishStory(area: AreaId): void {
  markSeen(area);
  setCameFrom(area, true);
  fly("hub", "hub", 0);
  closeStory();
}

/**
 * Wires a story to the hub: tells it which story is open (so leaving half-way flies back from that house) and returns the handler
 * for the scroll through the tail. `fadeEnd` 0 for the care story, which is on the map itself and has nothing to put back;
 * an interior story is told through `onReturn` how much of it is still out of its house (1..0).
 */
export function useStoryExit(area: AreaId, fadeEnd: number = TAIL.fadeEnd, onReturn?: (out: number) => void): (progress: number) => void {
  const hasLeft = useRef(false);
  useEffect(() => {
    setCameFrom(area);
    return () => { flow.exit = 0; };
  }, [area]);
  return useCallback((progress: number) => {
    if (fadeEnd > 0) onReturn?.(1 - Math.min(1, progress / fadeEnd));
    flow.exit = Math.max(0, (progress - fadeEnd) / (TAIL.pullEnd - fadeEnd));
    if (progress < TAIL.leaveAt || hasLeft.current) return;
    hasLeft.current = true;
    finishStory(area);
  }, [area, fadeEnd, onReturn]);
}

/**
 * Leaving an interior story half-way (Esc, "Harita", the browser's Back): the history has already stepped back, but the story must
 * first go back into its house. `retreat.isOn` asks the open interior to do so; it calls `retreat.onDone` when it is in.
 */
export const retreat: { isOn: boolean; onDone: (() => void) | null } = { isOn: false, onDone: null };
const OUT_OF_HOUSE = 0.02;

/** The story to show: the history's, except that an interior which is out of its house stays until it has gone back in. */
export function useHeldStory(story: AreaId | null): AreaId | null {
  const [held, setHeld] = useState(story);
  const [isRetreating, setIsRetreating] = useState(false);
  if (held !== story && !isRetreating) {
    if (held !== null && held !== "care" && emergence.area === held && emergence.amount > OUT_OF_HOUSE) setIsRetreating(true);
    else setHeld(story);
  }
  useEffect(() => {
    if (!isRetreating) return undefined;
    Object.assign(retreat, { isOn: true, onDone: () => setIsRetreating(false) });
    return () => { Object.assign(retreat, { isOn: false, onDone: null }); };
  }, [isRetreating]);
  return held;
}
