import { KEY } from "../stops";
import { eventProgress, ramp, stopPresence } from "../timeline";
import { LATE_AT, after, beside } from "./events";
import { badge, check, pill, pop } from "./icons";
import { GEO, glow, group, part, type Stage } from "./kit";
import { NEIGHBOUR_TOP } from "./layout";
import { WAKE_AT } from "./lights";
import { PAPER_COLOR } from "./palette";

/** Both shots are wide: their icons are drawn large. */
const WIDE_SIZE = 2.6;
const BREATH_SPEED = 1.4;
const RING_SIZE = 0.62;
const NEWS_LIFT = 0.7;

/**
 * The late evening dose at the mother's door: the dose stays due inside an open ring while the clock moves on, and closes into a check
 * once it is logged. Then, at the night stop, the neighbour's house hears that she is fine.
 */
export function addLateDose(stage: Stage): void {
  const { palette } = stage;
  const late = (pos: number): number => eventProgress(pos, KEY.late);
  const door = beside("gran", 0.6, 0.8);
  const open = (pos: number): number => stopPresence(pos, KEY.late) * (1 - after(late(pos), LATE_AT.taken - 0.04));
  pop(stage, { at: door, isIcon: true, amount: (pos) => open(pos) * WIDE_SIZE }, badge(PAPER_COLOR, pill(palette.thread, palette.lamp)));
  /* The ring breathes wider once the fifteen minutes have passed. */
  pop(stage, {
    at: door, isIcon: true,
    amount: (pos, time) => open(pos) * (1.05 + (0.06 + 0.1 * after(late(pos), LATE_AT.alert)) * Math.sin(time * BREATH_SPEED * (1 + after(late(pos), LATE_AT.alert)))) * WIDE_SIZE,
  }, part(GEO.ring, glow(palette.lamp), { scale: RING_SIZE }));
  pop(stage, { at: door, isIcon: true, amount: (pos) => stopPresence(pos, KEY.late) * after(late(pos), LATE_AT.taken) * WIDE_SIZE }, badge(palette.lamp, check(palette.ink)));

  /* Night: a small light over the neighbour's roof when the news reaches them. */
  const heard = (pos: number): number => ramp(pos, KEY.night - 1, KEY.night - 0.9) * ramp(eventProgress(pos, KEY.night), WAKE_AT.neighbour, WAKE_AT.neighbour + 0.08) * (1 - ramp(pos, KEY.closing - 0.6, KEY.closing - 0.45));
  pop(stage, { at: [NEIGHBOUR_TOP[0], NEIGHBOUR_TOP[1] + NEWS_LIFT, NEIGHBOUR_TOP[2]], isIcon: true, amount: (pos, time) => heard(pos) * (1 + 0.06 * Math.sin(time * BREATH_SPEED)) },
    group([part(GEO.blob, glow(palette.lamp), { scale: 0.34 }), part(GEO.blob, glow(palette.lamp, 0.25), { scale: 0.9 })]));
}
