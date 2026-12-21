import { useCallback, useEffect, useState, type RefObject } from "react";
import { useMapExit } from "./mapExit";
import { hasLeftMap, setLeftMap } from "./session";

/** The visitor has left the map once less than this share of the viewport still shows the hub. */
const LEFT_BELOW = 0.4;

/**
 * Whether scrolling on the hub leads into the stories, one after the other. It does until the visitor leaves the map: by the exit
 * button (carried out here: the page goes down to `target`) or by scrolling past the hub any other way. From then on the page under
 * the map scrolls like any page and coming back up to the map does not catch the scroll again; the rows and houses still open stories.
 */
export function useChain(hub: RefObject<HTMLElement | null>, target: string, isReduced: boolean): boolean {
  const [isOn, setIsOn] = useState(() => !hasLeftMap());
  const leave = useCallback(() => {
    setLeftMap(true);
    setIsOn(false);
  }, []);
  useMapExit(target, isReduced, leave);
  useEffect(() => {
    if (!isOn) return undefined;
    const onScroll = (): void => {
      const node = hub.current;
      if (node && node.getBoundingClientRect().bottom < window.innerHeight * LEFT_BELOW) leave();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [hub, isOn, leave]);
  return isOn;
}
