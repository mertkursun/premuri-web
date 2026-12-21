import { KEY } from "../stops";
import { eventProgress, ramp, stopPresence } from "../timeline";
import { AT, LATE_AT, after, beside, between, dutyHop } from "./events";
import { BUILDINGS, HUB_SIBLING, HUB_YOU, NEIGHBOUR_SIDE, roofTop, type BuildingId, type Vec3 } from "./layout";
import { WAKE_AT } from "./lights";

/** Tiny HTML labels pinned to scene points, so every event reads without the panel text. Ids map to `chips.*` copy. */

export interface ChipSpec {
  id: string;
  anchor: (pos: number) => Vec3;
  /** 0..1 visibility at a story position. */
  amount: (pos: number) => number;
  tone?: "care" | "lamp" | "ai" | "alert";
  /** Not part of a story: its amount is its own (story labels fade with the story's share of the map, see worldState.ts). */
  isFree?: boolean;
}

const CHIP_RISE = 0.95;
const INTRO_END = 0.22;
const PHONE_RISE = 2.4;
const lift = ([x, y, z]: Vec3, dy = CHIP_RISE): Vec3 => [x, y + dy, z];
const fixed = (at: Vec3) => () => at;
const intro = (pos: number): number => 1 - ramp(pos, INTRO_END - 0.12, INTRO_END);
const closing = (pos: number): number => ramp(pos, KEY.closing - 0.5, KEY.closing - 0.4);
const night = (pos: number): number => eventProgress(pos, KEY.night);
const late = (pos: number): number => eventProgress(pos, KEY.late);
const atLate = (pos: number, show: number): number => stopPresence(pos, KEY.late) * show;

/** A chip tied to one stop: visible while `show` (a function of that stop's event progress) says so. */
const event = (id: string, stop: number, building: BuildingId, show: (ev: number) => number, tone?: ChipSpec["tone"], dy = 0): ChipSpec => ({
  id, tone, anchor: fixed(lift(beside(building, 0.2, dy))), amount: (pos) => stopPresence(pos, stop) * show(eventProgress(pos, stop)),
});

/** The opening names the three homes; the hospital and the pharmacy are named when the story stops there. */
const PLACE_AT: Record<BuildingId, (pos: number) => number> = {
  gran: (pos) => Math.max(intro(pos), closing(pos)),
  you: (pos) => Math.max(intro(pos), closing(pos)),
  sibling: (pos) => Math.max(intro(pos), stopPresence(pos, KEY.duty), stopPresence(pos, KEY.late), closing(pos)),
  pharmacy: (pos) => stopPresence(pos, KEY.pharmacy),
  hospital: (pos) => stopPresence(pos, KEY.visit),
};
const PLACE_LIFT: Record<BuildingId, number> = { gran: 0.7, you: 0.7, sibling: 0.7, pharmacy: 2.6, hospital: 2.4 };
const PLACES: readonly ChipSpec[] = BUILDINGS.map((b) => ({ id: `place.${b.id}`, anchor: fixed(lift(roofTop(b.id), PLACE_LIFT[b.id])), amount: PLACE_AT[b.id] }));

export const CHIPS: readonly ChipSpec[] = [
  ...PLACES,
  { id: "phone", anchor: fixed(lift(HUB_YOU, PHONE_RISE)), amount: (pos) => Math.max(stopPresence(pos, KEY.dose), stopPresence(pos, KEY.night)), tone: "lamp" },
  {
    id: "phoneSibling", anchor: fixed(lift(HUB_SIBLING, PHONE_RISE)), tone: "lamp",
    amount: (pos) => Math.max(stopPresence(pos, KEY.dose), stopPresence(pos, KEY.night) * (1 - after(night(pos), WAKE_AT.call - 0.08))),
  },
  {
    id: "taken", tone: "care", anchor: fixed(lift(beside("gran", 0.2, 2.2))),
    amount: (pos) => Math.max(stopPresence(pos, KEY.dose) * after(eventProgress(pos, KEY.dose), AT.dose.taken + 0.04), atLate(pos, after(late(pos), LATE_AT.taken + 0.04))),
  },
  event("bp", KEY.vitals, "gran", (ev) => after(ev, AT.vitals.saved + 0.04), "care"),
  /* The appointment: saved on your sibling's phone, then on yours. */
  { id: "apptSaved", tone: "care", anchor: fixed(lift(HUB_SIBLING, PHONE_RISE)), amount: (pos) => stopPresence(pos, KEY.appt) * after(eventProgress(pos, KEY.appt), AT.appt.saved) },
  { id: "apptShared", tone: "lamp", anchor: fixed(lift(HUB_YOU, PHONE_RISE)), amount: (pos) => stopPresence(pos, KEY.appt) * after(eventProgress(pos, KEY.appt), AT.appt.shared + 0.06) },
  event("recording", KEY.visit, "hospital", (ev) => between(ev, AT.visit.recording, AT.visit.summary - 0.08), "lamp"),
  event("summary", KEY.visit, "hospital", (ev) => after(ev, AT.visit.summary), "care"),
  event("added", KEY.pharmacy, "pharmacy", (ev) => between(ev, AT.pharmacy.added, AT.pharmacy.warned - 0.06), "care"),
  event("interaction", KEY.pharmacy, "pharmacy", (ev) => after(ev, AT.pharmacy.warned), "lamp"),
  { id: "dutySibling", anchor: fixed(lift(HUB_SIBLING, PHONE_RISE)), amount: (pos) => stopPresence(pos, KEY.duty) * ramp(dutyHop(pos), 0.9, 1), tone: "lamp" },
  /* The late dose: the clock moves on at the mother's door, the alert reaches the phone on duty, yours stays quiet. */
  event("lateDue", KEY.late, "gran", (ev) => between(ev, 0.02, LATE_AT.alert - 0.08), "lamp", 2.2),
  event("lateOver", KEY.late, "gran", (ev) => between(ev, LATE_AT.alert, LATE_AT.taken - 0.06), "alert", 2.2),
  { id: "lateAlert", anchor: fixed(lift(HUB_SIBLING, PHONE_RISE)), amount: (pos) => atLate(pos, between(late(pos), LATE_AT.alert + 0.04, LATE_AT.call - 0.08)), tone: "lamp" },
  { id: "lateQuiet", anchor: fixed(lift(HUB_YOU, PHONE_RISE)), amount: (pos) => atLate(pos, after(late(pos), LATE_AT.alert + 0.06)) },
  event("missed", KEY.night, "gran", (ev) => between(ev, 0.02, WAKE_AT.gran - 0.06), "lamp", 2.2),
  { id: "called", anchor: fixed(lift(HUB_SIBLING, PHONE_RISE)), amount: (pos) => Math.max(stopPresence(pos, KEY.night) * between(night(pos), WAKE_AT.call, WAKE_AT.gran + 0.1), atLate(pos, between(late(pos), LATE_AT.call, LATE_AT.taken + 0.1))), tone: "care" },
  event("fine", KEY.night, "gran", (ev) => after(ev, WAKE_AT.gran + 0.04), "lamp", 2.2),
  event("noteSaved", KEY.notes, "gran", (ev) => after(ev, AT.notes.saved), "care", 2.2),
  { id: "taskYours", tone: "care", anchor: fixed(lift(HUB_YOU, PHONE_RISE)), amount: (pos) => stopPresence(pos, KEY.tasks) * after(eventProgress(pos, KEY.tasks), AT.tasks.yours) },
  { id: "taskTheirs", tone: "care", anchor: fixed(lift(HUB_SIBLING, PHONE_RISE)), amount: (pos) => stopPresence(pos, KEY.tasks) * after(eventProgress(pos, KEY.tasks), AT.tasks.theirs) },
  { id: "neighbour", anchor: fixed(NEIGHBOUR_SIDE), amount: (pos) => stopPresence(pos, KEY.night) * after(night(pos), WAKE_AT.neighbour + 0.02), tone: "lamp" },
];
