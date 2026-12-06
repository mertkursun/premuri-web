import { motionValue } from "motion/react";
import type { AreaId } from "../../config/areas";
import { ease, shareOf } from "./flight";

/**
 * State of the one live map behind the home page and its stories (no three.js, no React): the scene and the HTML sky both read it.
 * `worldProgress` is the care story's scroll progress (0 on the hub). `flow.exit` is the scroll-driven pull-out at a story's end.
 * `flow.cover` says how much an interior story (ring, dial, nursery) hides the map: at 1 the map rests.
 */
export const worldProgress = motionValue(0);
/** The pregnancy story's scroll progress (0 on the hub): its path is on the same map. */
export const pathProgress = motionValue(0);
export const flow = { exit: 0, cover: 0 };
/** What the hub points at on the map: the area under the pointer or focus, the one offered next, the ones already watched. */
export const marks: { active: AreaId | null; next: AreaId | null; seen: readonly AreaId[] } = { active: null, next: null, seen: [] };

/** How much of the care story is on the map now (0 = the bare hub, 1 = the story): the hub flight in or out, times the pull-out. */
export const storyShare = (now: number): number => shareOf("care", now) * (1 - ease(Math.min(1, Math.max(0, flow.exit))));
/** The same for the pregnancy story's path of stones. */
export const pathShare = (now: number): number => shareOf("pregnancy", now) * (1 - ease(Math.min(1, Math.max(0, flow.exit))));
