import type { ChipSpec } from "../../scene/chipSpecs";
import type { Vec3 } from "../../scene/layout";
import { between } from "../../scene/events";
import { eventProgress, ramp, stopPresence } from "../../timeline";
import { CONTACTS, FRONT_POINT, answeredAmount, onRing, ringTurn, tileAngle, toWorld } from "../days";
import { MOMENT, PERSONAL_KEY, PERSONAL_STOPS } from "../stops";

const ABOVE_TILE = 2.3;
const CONTACT_HEIGHT = 2.3;
/** Event labels sit one row above the day label. */
const ROW = 1.15;
const DAY_ANCHOR: Vec3 = [FRONT_POINT[0], FRONT_POINT[1] + ABOVE_TILE, FRONT_POINT[2]];
const EVENT_ANCHOR: Vec3 = [DAY_ANCHOR[0], DAY_ANCHOR[1] + ROW, DAY_ANCHOR[2]];
const dayOf = (key: number): number => PERSONAL_STOPS[key - 1].day;

/** Over an emergency contact standing by a day's tile (side -1: the first contact, 1: the next). */
const overContact = (day: number, side: number) => (pos: number): Vec3 => {
  const [x, , z] = toWorld(onRing(tileAngle(day) + side * CONTACTS.spread, CONTACTS.radius), ringTurn(pos));
  return [x, CONTACT_HEIGHT, z];
};
const checkin = (pos: number): number => eventProgress(pos, PERSONAL_KEY.checkin);
const atCheckin = (pos: number, show: number): number => stopPresence(pos, PERSONAL_KEY.checkin) * show;

/** One day label per stop above the raised tile (the AI stops carry the AI dot), the emergency contacts' label and the check-in's steps. Ids map to `chips.*`. */
export const PERSONAL_CHIPS: readonly ChipSpec[] = [
  ...PERSONAL_STOPS.slice(0, -1).map((stop, index): ChipSpec => ({
    id: stop.id,
    anchor: () => DAY_ANCHOR,
    amount: (pos) => stopPresence(pos, index + 1),
    tone: stop.isAi ? "ai" : stop.id === "sos" ? "alert" : "lamp",
  })),
  ...([["contacts", 1], ["contactsOther", -1]] as const).map(([id, side]): ChipSpec => ({
    id, anchor: overContact(dayOf(PERSONAL_KEY.sos), side), tone: "alert",
    amount: (pos) => stopPresence(pos, PERSONAL_KEY.sos) * ramp(eventProgress(pos, PERSONAL_KEY.sos), 0.12, 0.3),
  })),
  { id: "checkinSelf", anchor: () => EVENT_ANCHOR, tone: "lamp", amount: (pos) => atCheckin(pos, between(checkin(pos), MOMENT.reminded, MOMENT.answered - 0.08)) },
  { id: "checkinFirst", anchor: overContact(dayOf(PERSONAL_KEY.checkin), -1), tone: "lamp", amount: (pos) => atCheckin(pos, ramp(checkin(pos), MOMENT.firstContact + 0.08, MOMENT.firstContact + 0.16)) },
  { id: "checkinNext", anchor: overContact(dayOf(PERSONAL_KEY.checkin), 1), tone: "lamp", amount: (pos) => atCheckin(pos, ramp(checkin(pos), MOMENT.nextContact + 0.08, MOMENT.nextContact + 0.16)) },
  { id: "checkinOkay", anchor: () => EVENT_ANCHOR, tone: "care", amount: (pos) => atCheckin(pos, answeredAmount(pos)) },
];
