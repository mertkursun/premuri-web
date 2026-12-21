import type { ChipSpec } from "../scene/chipSpecs";
import type { Vec3 } from "../scene/layout";
import { eventProgress, ramp, stopPresence } from "../timeline";
import { AI_STOPS, CHECKUP_AT, PATH_KEY, PATH_STOP_IDS, SENT_AT } from "./moments";
import { WEEKS, weekAt, weekPoint } from "./stones";
import { walk } from "./walk";

const RISE = 1.35;
/** The check-up stone the check-up stop points at (the next large stone after week 12). */
const CHECKUP_WEEK = 16;
const above = ([x, y, z]: Vec3, rise: number): Vec3 => [x, y + rise, z];

/**
 * Labels of the pregnancy path, on the live map: the week of each stop over the lamp that stands on it, the next check-up stone pointed out at the check-up stop and the news that
 * goes out when labour has started. They follow the path's own position, not the care story's. Ids map to `storyPregnancy:chips.*`.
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
    amount: () => walk.share * stopPresence(walk.pos, PATH_KEY.labor) * ramp(eventProgress(walk.pos, PATH_KEY.labor), SENT_AT, SENT_AT + 0.1),
    tone: "care",
  },
  {
    id: "path-checkup",
    isFree: true,
    anchor: () => above(weekPoint(CHECKUP_WEEK), RISE - 0.45),
    amount: () => walk.share * stopPresence(walk.pos, PATH_KEY.checkups) * ramp(eventProgress(walk.pos, PATH_KEY.checkups), CHECKUP_AT, CHECKUP_AT + 0.12),
    tone: "lamp",
  },
];
