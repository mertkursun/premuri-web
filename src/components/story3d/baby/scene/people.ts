import { GEO, group, lit, part, type Stage } from "../../scene/kit";
import type { Vec3 } from "../../scene/layout";
import { lerp, ramp } from "../../timeline";
import { SPOT } from "../spots";
import { BABY_KEY } from "../stops";
import { BLANKET_COLOR, CARER_COLORS, PAPER_COLOR, SKIN_COLOR, readRoomPalette } from "./colors";
import { show } from "../../scene/facing";
import { person } from "./kit";

/** People are drawn a little large for the room, so they read at story size. */
const ADULT = 1.5;
const mix = (from: Vec3, to: Vec3, t: number): Vec3 => [lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t)];
const during = (pos: number, key: number): number => ramp(pos, key - 0.55, key - 0.3) * (1 - ramp(pos, key + 0.02, key + 0.25));
const gathered = (pos: number): number => ramp(pos, BABY_KEY.closing - 0.6, BABY_KEY.closing - 0.3);
/** 0..1: the baby has been laid in the crib (start of the sleep stop). */
export const laidDown = (pos: number): number => ramp(pos, BABY_KEY.sleep - 0.5, BABY_KEY.sleep - 0.25);

/** The baby, the parent on the night shift, the other parent in the morning, grandma at noon; everyone again at the closing. */
export function addPeople(stage: Stage): void {
  const palette = readRoomPalette();
  const [night, morning, grandma] = [person(CARER_COLORS[0], ADULT), person(CARER_COLORS[1], ADULT), person(CARER_COLORS[2], ADULT * 0.9)];
  const baby = group([
    part(GEO.body, lit(BLANKET_COLOR), { turn: [0, 0, Math.PI / 2], scale: 2 }),
    part(GEO.orb, lit(SKIN_COLOR), { at: [0.48, 0.06, 0], scale: 0.25 }),
  ]);
  baby.rotation.y = Math.PI / 4;
  const bottle = group([
    part(GEO.post, lit(PAPER_COLOR), { at: [0, 0.2, 0], scale: [0.2, 0.4, 0.2] }),
    part(GEO.post, lit(palette.area), { at: [0, 0.46, 0], scale: [0.13, 0.12, 0.13] }),
  ], [SPOT.grandma[0] - 0.55, 1.7, SPOT.grandma[2] + 0.6]);
  stage.root.add(night, morning, grandma, baby, bottle);
  stage.onFrame((pos) => {
    const laid = laidDown(pos);
    const all = gathered(pos);
    /* Night shift: seated with the baby, then at the crib, then off to sleep. */
    const awake = 1 - ramp(pos, BABY_KEY.sleep + 0.02, BABY_KEY.sleep + 0.3);
    night.position.set(...(all > 0 ? SPOT.closing[0] : mix(SPOT.seat, SPOT.cribside, laid)));
    /* The fever night: the same parent is back at the crib. */
    show(night, Math.max(ramp(pos, 0.1, 0.4) * awake, during(pos, BABY_KEY.fever), during(pos, BABY_KEY.prep), during(pos, BABY_KEY.solids), all), all > 0 ? 1 : lerp(0.86, 1, laid));
    morning.position.set(...(all > 0 ? SPOT.closing[1] : SPOT.parent));
    /* The other parent takes the night over in the morning, gets the new task in the afternoon and listens back to the check-up. */
    show(morning, Math.max(during(pos, BABY_KEY.handover), during(pos, BABY_KEY.tasks), during(pos, BABY_KEY.visit), all));
    grandma.position.set(...(all > 0 ? SPOT.closing[2] : SPOT.grandma));
    show(grandma, Math.max(during(pos, BABY_KEY.grandma), all));
    show(bottle, during(pos, BABY_KEY.grandma));
    baby.position.set(...mix(SPOT.arms, SPOT.inCrib, laid));
    show(baby, ramp(pos, 0.1, 0.4));
  });
}
