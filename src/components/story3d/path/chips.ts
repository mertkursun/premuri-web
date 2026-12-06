import type { ChipSpec } from "../scene/chipSpecs";
import type { Vec3 } from "../scene/layout";
import { eventProgress, ramp, stopPresence } from "../timeline";
import { AI_STOPS, PATH_KEY, PATH_STOP_IDS, REGULAR_AT } from "./moments";
import { WEEKS, weekAt, weekPoint } from "./stones";
import { walk } from "./walk";

const RISE = 1.35;
const above = ([x, y, z]: Vec3, rise: number): Vec3 => [x, y + rise, z];

/**
 * Labels of the pregnancy path, on the live map: the week of each stop over the lamp that stands on it, and the news that went out at
 * the contraction stop. They follow the path's own position, not the care story's. Ids map to `storyPregnancy:chips.*`.
 */
export const PATH_CHIPS: readonly ChipSpec[] = [
  ...PATH_STOP_IDS.map((id): ChipSpec => ({
    id: `path-${id}`,
    isFree: true,
    anchor: () => above(weekPoint(weekAt(walk.pos)), RISE),
    amount: () => walk.share * stopPresence(walk.pos, PATH_KEY[id]),
    tone: AI_STOPS.includes(id) ? "ai" : "lamp",
  })),
  {
    id: "path-told",
    isFree: true,
    anchor: () => above(weekPoint(WEEKS), RISE + 0.5),
    amount: () => walk.share * stopPresence(walk.pos, PATH_KEY.counters) * ramp(eventProgress(walk.pos, PATH_KEY.counters), REGULAR_AT + 0.26, REGULAR_AT + 0.36),
    tone: "care",
  },
];
