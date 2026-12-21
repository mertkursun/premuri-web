import type { ChipSpec } from "../scene/chipSpecs";
import type { Vec3 } from "../scene/layout";
import { ramp } from "../timeline";
import { CYCLE_AT } from "./spots";
import { DIAL_STOPS, MOMENT, eventOf, presenceOf, type DialStopId } from "./stops";
import { DIAL, FERTILE, onDial, onRim } from "./world";

const above = ([x, y, z]: Vec3, rise: number): Vec3 => onDial(x, y + rise, z);

/** Where each stop's label sits: over the thing that is happening. */
const ANCHOR: Record<DialStopId, (pos: number) => Vec3> = {
  entry: () => above(CYCLE_AT.log, 0.6),
  mode: () => above(CYCLE_AT.mode, 0.85),
  pattern: () => above(CYCLE_AT.summary, 0.75),
  partner: () => above(CYCLE_AT.partner, 0.75),
  ring: () => above(CYCLE_AT.reminder, 0.6),
};

/** One label per stop of the dial (the AI stop carries the AI dot; the ending's sits on the discreet reminder), plus the estimate at the top and the estimated fertile window. Ids map to `chips.*`. */
export const DIAL_CHIPS: readonly ChipSpec[] = [
  ...DIAL_STOPS.map((stop): ChipSpec => ({
    id: stop.id,
    anchor: ANCHOR[stop.id],
    amount: (pos) => presenceOf(stop.id, pos),
    tone: stop.isAi ? "ai" : "lamp",
  })),
  {
    id: "estimate",
    anchor: () => onDial(0, DIAL.plate + 0.25, 0.3),
    amount: (pos) => presenceOf("entry", pos) * ramp(eventOf("entry", pos), 0.62, 0.74),
    tone: "lamp",
  },
  {
    id: "window",
    anchor: () => onRim((FERTILE.from + FERTILE.to) / 2, DIAL.plate + 0.15),
    amount: (pos) => presenceOf("mode", pos) * ramp(eventOf("mode", pos), MOMENT.window - 0.06, MOMENT.window + 0.06),
    tone: "lamp",
  },
];
