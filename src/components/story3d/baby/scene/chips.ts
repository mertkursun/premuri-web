import type { ChipSpec } from "../../scene/chipSpecs";
import type { Vec3 } from "../../scene/layout";
import { eventProgress, ramp, stopPresence } from "../../timeline";
import { CALENDAR, CHART, CRIB, ROOM, onLeftWall, onRightWall } from "../room";
import { AT, SPOT } from "../spots";
import { BABY_KEY, BABY_STOPS, MOMENT, type BabyStopId } from "../stops";

const above = ([x, y, z]: Vec3, rise: number): Vec3 => [x, y + rise, z];
/** Where each stop's time label sits: over the thing that is happening. */
const ANCHOR: Record<Exclude<BabyStopId, "closing">, Vec3> = {
  feed: above(AT.note, 1.25),
  sleep: above(CRIB.at, 3.6),
  handover: above(SPOT.parent, 3.3),
  grandma: above(SPOT.grandma, 3.1),
  tasks: above(SPOT.parent, 3.5),
  fever: above(AT.fever, 1.25),
  vaccine: above(AT.card, 1.3),
  prep: above(AT.prep, 1.45),
  visit: above(AT.visit, 1.4),
  solids: above(AT.solids, 1.05),
  growth: onLeftWall((CHART.fromZ + CHART.toZ) / 2, CHART.bottom + CHART.height + 0.7, 0.2),
};

/** One time label per stop (the AI stops carry the AI dot), plus the new task of the afternoon, the source list of the fever night and the reminder on the wall calendar. Ids map to `chips.*`. */
export const BABY_CHIPS: readonly ChipSpec[] = [
  ...BABY_STOPS.slice(0, -1).map((stop, index): ChipSpec => ({
    id: stop.id,
    anchor: () => ANCHOR[stop.id as Exclude<BabyStopId, "closing">],
    amount: (pos) => stopPresence(pos, index + 1),
    tone: stop.isAi ? "ai" : "lamp",
  })),
  {
    id: "signs",
    anchor: () => above(AT.fever, -1.2),
    amount: (pos) => stopPresence(pos, BABY_KEY.fever) * ramp(eventProgress(pos, BABY_KEY.fever), MOMENT.signs, MOMENT.signs + 0.12),
    tone: "lamp",
  },
  {
    id: "assigned",
    anchor: () => above(AT.tasks, -1.05),
    amount: (pos) => stopPresence(pos, BABY_KEY.tasks) * ramp(eventProgress(pos, BABY_KEY.tasks), MOMENT.assigned, MOMENT.assigned + 0.12),
    tone: "lamp",
  },
  {
    id: "reminder",
    anchor: () => onRightWall(CALENDAR.x - 1.5, Math.min(ROOM.height, CALENDAR.y + CALENDAR.height / 2 + 0.75), 0.2),
    amount: (pos) => stopPresence(pos, BABY_KEY.vaccine) * ramp(eventProgress(pos, BABY_KEY.vaccine), MOMENT.read + 0.3, MOMENT.read + 0.42),
    tone: "lamp",
  },
];
