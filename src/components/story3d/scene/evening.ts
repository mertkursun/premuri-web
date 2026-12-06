import { KEY } from "../stops";
import { cameraKey, eventProgress, ramp, stopPresence } from "../timeline";
import { beside, dutyHop } from "./events";
import { badge, check, pop } from "./icons";
import { GEO, glow, group, part, type Stage } from "./kit";
import { buildingById } from "./layout";
import { WAKE_AT } from "./lights";
import { threadById, threadPoint } from "./threads";

const RING_RADIUS = 3;
const RING_LIFT = 0.25;
const BEACON_SIZE = 0.42;
const BREATH_SPEED = 1.4;
/** The night shot is wide: its icons are drawn large. */
const NIGHT_SIZE = 2.4;

const FAMILY = threadById("family");
const SIBLING = buildingById("sibling");

/** The "on duty" marker: a light that travels from your phone to your sibling's, then a ring around their house. */
function addDutyMarker(stage: Stage): void {
  const color = stage.palette.lamp;
  const beacon = group([part(GEO.blob, glow(color), { scale: BEACON_SIZE }), part(GEO.blob, glow(color, 0.25), { scale: BEACON_SIZE * 2.4 })]);
  const shown = (pos: number): number => ramp(cameraKey(pos), KEY.duty - 0.6, KEY.duty - 0.2);
  pop(stage, { at: FAMILY.from, travel: (pos) => threadPoint(FAMILY, dutyHop(pos)), amount: (pos) => shown(pos) * (1 - ramp(dutyHop(pos), 0.94, 1)) }, beacon);
  pop(stage, {
    at: [SIBLING.x, SIBLING.base + RING_LIFT, SIBLING.z],
    amount: (pos, time) => shown(pos) * ramp(dutyHop(pos), 0.9, 1) * (1 + 0.03 * Math.sin(time * 2)),
  }, part(GEO.ring, glow(color), { scale: RING_RADIUS, turn: [Math.PI / 2, 0, 0] }));
}

/** Evening hand-over and the night stop: a quiet "not yet" ring at the mother's house, then her answer. */
export function addEvening(stage: Stage): void {
  const { palette } = stage;
  addDutyMarker(stage);
  const night = (pos: number) => eventProgress(pos, KEY.night);
  const door = beside("gran", 0.6, 0.8);
  /* An empty ring, breathing slowly: the check-in is expected, not alarming. */
  pop(stage, {
    at: door, isIcon: true,
    amount: (pos, time) => stopPresence(pos, KEY.night) * (1 - ramp(night(pos), WAKE_AT.gran, WAKE_AT.gran + 0.08)) * (1.05 + 0.1 * Math.sin(time * BREATH_SPEED)) * NIGHT_SIZE,
  }, group([part(GEO.ring, glow(palette.lamp), { scale: 0.55 }), part(GEO.disc, glow(palette.lamp, 0.22), { scale: 0.55 })]));
  pop(stage, { at: door, isIcon: true, amount: (pos) => stopPresence(pos, KEY.night) * ramp(night(pos), WAKE_AT.gran + 0.04, WAKE_AT.gran + 0.12) * NIGHT_SIZE }, badge(palette.lamp, check(palette.ink)));
}
