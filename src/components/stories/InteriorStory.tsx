import { useAnimationFrame } from "motion/react";
import { useCallback, useLayoutEffect, useRef } from "react";
import type { AreaId } from "../../config/areas";
import StoryEnd from "../hub/StoryEnd";
import { FLIGHT_MS, destination, ease, fly, flightProgress } from "../hub/flight";
import { join, pushedIn } from "../hub/join";
import { PACE } from "../hub/pace";
import { holdScroll } from "../hub/scrollLock";
import { mainHouse, viewOf } from "../hub/world";
import { useWorld } from "../hub/worldContext";
import { flow } from "../hub/worldFlow";
import { toScreen } from "../story3d/scene/rig";
import { emergence } from "../story3d/scene/worldState";
import SpecStory from "../story3d/SpecStory";
import type { SpecStop, StoryConfig } from "../story3d/storyConfig";
import { retreat, useStoryExit } from "./storyFlow";
import "./stories.css";

/** Coming out of the house takes this long once the interior has drawn its first frame; going back in on leaving half-way, less. */
const EMERGE_MS = 1150 * PACE;
const RETREAT_MS = 750 * PACE;
/** A dial does not stand on the map: it grows out of its house while the map dims behind it and the camera leans in this much. */
const DIAL_PUSH = 1.22;
const MAX_STEP_MS = 250;
/** Share of the flight to the house after which the story starts to come out of it. */
const START_AT = 0.62;
/** Where on the house a dial comes out, as a share of its height (the lit window). */
const WINDOW_AT = 0.62;
type Kind = "ring" | "room" | "dial";
const kindOf = (area: AreaId): Kind => (area === "personal" ? "ring" : area === "baby" ? "room" : "dial");

/**
 * A story that plays inside one of the map's houses (ring, dial, nursery). Its scene is laid over the live map, which stays mounted
 * and visible under it, and comes out of that very house: `emergence` 0 is the house on the map, 1 the story as written. On the way
 * in it is timed (it starts when the interior's first frame is there); through the story's last section the scroll drives it back.
 * With motion or WebGL off there is no map under it: the same stops as a plain page, then a link back.
 */
export default function InteriorStory<Stop extends SpecStop>({ area, config }: { area: AreaId; config: StoryConfig<Stop> }) {
  const { isLive } = useWorld();
  const host = useRef<HTMLDivElement>(null);
  const state = useRef({ isReady: false, timed: 0, scrolled: 1, hasRetreated: false, last: 0 });
  const onReturn = useCallback((out: number) => { state.current.scrolled = out; }, []);
  const onExit = useStoryExit(area, undefined, onReturn);
  const onReady = useCallback(() => { state.current.isReady = true; }, []);
  const kind = kindOf(area);

  useLayoutEffect(() => {
    if (!isLive) return undefined;
    /* Entered by a history step (Forward) rather than from the hub's flight: the camera flies to the house all the same. */
    if (destination() !== area) fly("hub", area, FLIGHT_MS.launch);
    Object.assign(emergence, { area, amount: 0 });
    return () => {
      Object.assign(emergence, { area: null, amount: 0 });
      join.target = null;
      flow.cover = 0;
    };
  }, [area, isLive]);

  useAnimationFrame(() => {
    const node = host.current;
    const now = state.current;
    /* The wall clock, not the frame count: on a slow machine the move takes as long and only shows fewer frames. */
    const time = performance.now();
    const delta = now.last === 0 ? 0 : Math.min(MAX_STEP_MS, time - now.last);
    now.last = time;
    /* It waits for its first frame; the camera is still easing in when it starts, so the two moves are one. */
    if (!node || !now.isReady || (now.timed === 0 && !retreat.isOn && flightProgress(time) < START_AT)) return;
    if (retreat.isOn && !now.hasRetreated && now.timed >= 1) holdScroll(RETREAT_MS);
    now.timed = retreat.isOn ? Math.max(0, now.timed - delta / RETREAT_MS) : Math.min(1, now.timed + delta / EMERGE_MS);
    const amount = Math.min(ease(now.timed), now.scrolled);
    emergence.amount = amount;
    node.style.setProperty("--emerge", amount.toFixed(4));
    node.dataset.out = String(amount >= 1);
    /* The ring and the room end up covering the map, which then rests; a dial leaves it in sight. */
    flow.cover = kind !== "dial" && amount >= 1 ? 1 : 0;
    if (kind === "dial") {
      const size = { width: window.innerWidth, height: node.querySelector(".s3d__stage")?.clientHeight ?? window.innerHeight };
      const house = mainHouse(area);
      const [x, y] = toScreen([house.x, house.base + house.height * WINDOW_AT, house.z], viewOf(area, size), size);
      node.style.setProperty("--from-x", `${x.toFixed(1)}px`);
      node.style.setProperty("--from-y", `${y.toFixed(1)}px`);
      join.target = pushedIn(area, size, DIAL_PUSH);
    }
    if (retreat.isOn && now.timed <= 0 && !now.hasRetreated) {
      now.hasRetreated = true;
      retreat.onDone?.();
    }
  });

  if (!isLive) {
    return (
      <>
        <SpecStory config={config} />
        <StoryEnd area={area} />
      </>
    );
  }
  return (
    <div ref={host} className="storyhost" data-kind={kind} style={{ ["--emerge" as string]: 0 }}>
      <SpecStory config={config} overlay={{ onExit, onReady }} />
    </div>
  );
}
