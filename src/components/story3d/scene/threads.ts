import { KEY } from "../stops";
import { eventProgress, ramp, stopPresence } from "../timeline";
import { AT, HOP, LATE_AT, between, quadAt } from "./events";
import { HUB_SIBLING, HUB_YOU, roofTop, type Vec3 } from "./layout";
import { WAKE_AT } from "./lights";

/** Who a thread delivers to: one of the two phones, or the mother's house. */
export type ThreadEnd = "you" | "sibling" | "gran";

export interface ThreadSpec {
  id: string;
  from: Vec3;
  to: Vec3;
  ends: ThreadEnd;
  /** How far the arc rises above its higher end. */
  lift: number;
  radius: number;
  /** Offset (0..1) of this thread's pulse loop so pulses do not all travel in step. */
  phase: number;
  opacity: (pos: number) => number;
  pulse: (pos: number) => number;
}

const MAIN_RADIUS = 0.15;
const BRANCH_RADIUS = 0.09;
const QUIET = 0.65;

/** Before the first scroll the care already travels along every thread. */
const opening = (pos: number): number => 0.75 * (1 - ramp(pos, 0.12, 0.3));
/** All threads pulse together once the camera pulls back for the closing. */
const closing = (pos: number): number => ramp(pos, KEY.closing - 1 + 0.35, KEY.closing - 1 + 0.5);
const during = (stop: number, from: number) => (pos: number): number => stopPresence(pos, stop) * ramp(eventProgress(pos, stop), from, from + 0.1);
const night = (pos: number): number => eventProgress(pos, KEY.night);
/** The mother's threads go quiet while her check-in is missing, and return when she answers. */
const quietNight = (pos: number): number => stopPresence(pos, KEY.night) * (1 - ramp(night(pos), WAKE_AT.gran, WAKE_AT.gran + 0.1));
/** The missed check-in reaches both phones at the same moment. */
const alert = (pos: number): number => stopPresence(pos, KEY.night) * between(night(pos), WAKE_AT.alert, WAKE_AT.call);
/** The late dose alert goes to the person on duty only: your thread stays still. */
const late = (pos: number): number => eventProgress(pos, KEY.late);
const lateAlert = (pos: number): number => stopPresence(pos, KEY.late) * between(late(pos), LATE_AT.alert, LATE_AT.call);
const lateCall = (pos: number): number => stopPresence(pos, KEY.late) * ramp(late(pos), LATE_AT.call - 0.04, LATE_AT.call + 0.06);
const care = (pos: number): number => 1 - QUIET * quietNight(pos);
const news = (pos: number): number =>
  Math.max(opening(pos), during(KEY.dose, AT.dose.taken)(pos), during(KEY.vitals, AT.vitals.saved)(pos), alert(pos), during(KEY.notes, AT.notes.saved)(pos), closing(pos));
/** Your sibling's appointment and the shared tasks travel from their phone to yours and to the mother's house. */
const apptShared = (pos: number): number => stopPresence(pos, KEY.appt) * ramp(eventProgress(pos, KEY.appt), AT.appt.shared - 0.1, AT.appt.shared);
const tasksShared = (pos: number): number => stopPresence(pos, KEY.tasks) * ramp(eventProgress(pos, KEY.tasks), AT.tasks.yours - 0.1, AT.tasks.yours);

export const THREADS: readonly ThreadSpec[] = [
  { id: "you", from: roofTop("gran"), to: HUB_YOU, ends: "you", lift: 5, radius: MAIN_RADIUS, phase: 0, opacity: care, pulse: news },
  { id: "sibling", from: roofTop("gran"), to: HUB_SIBLING, ends: "sibling", lift: 4, radius: MAIN_RADIUS, phase: 0.45, opacity: care, pulse: (pos) => Math.max(news(pos), lateAlert(pos)) },
  {
    id: "family", from: HUB_YOU, to: HUB_SIBLING, ends: "sibling", lift: 3, radius: BRANCH_RADIUS, phase: 0.2,
    opacity: () => 0.85,
    pulse: (pos) => Math.max(opening(pos) * 0.7, during(KEY.duty, HOP.from)(pos), closing(pos)),
  },
  {
    id: "summary", from: roofTop("hospital"), to: HUB_YOU, ends: "you", lift: 6.5, radius: BRANCH_RADIUS, phase: 0.1,
    opacity: (pos) => stopPresence(pos, KEY.visit) * ramp(eventProgress(pos, KEY.visit), AT.visit.summary - 0.1, AT.visit.summary),
    pulse: during(KEY.visit, AT.visit.summary),
  },
  {
    id: "medication", from: roofTop("pharmacy"), to: HUB_YOU, ends: "you", lift: 8, radius: BRANCH_RADIUS, phase: 0.6,
    opacity: (pos) => stopPresence(pos, KEY.pharmacy) * ramp(eventProgress(pos, KEY.pharmacy), AT.pharmacy.added - 0.1, AT.pharmacy.added),
    pulse: during(KEY.pharmacy, AT.pharmacy.added),
  },
  {
    id: "call", from: HUB_SIBLING, to: roofTop("gran"), ends: "gran", lift: 7.5, radius: BRANCH_RADIUS, phase: 0.3,
    opacity: (pos) => Math.max(stopPresence(pos, KEY.night) * ramp(night(pos), WAKE_AT.call - 0.04, WAKE_AT.call + 0.06), lateCall(pos), apptShared(pos)),
    pulse: (pos) => Math.max(during(KEY.night, WAKE_AT.call)(pos), lateCall(pos) * (1 - ramp(late(pos), LATE_AT.taken + 0.06, LATE_AT.taken + 0.16)), during(KEY.appt, AT.appt.shared)(pos)),
  },
  {
    id: "share", from: HUB_SIBLING, to: HUB_YOU, ends: "you", lift: 4.5, radius: BRANCH_RADIUS, phase: 0.75,
    opacity: (pos) => Math.max(apptShared(pos), tasksShared(pos)),
    pulse: (pos) => Math.max(during(KEY.appt, AT.appt.shared)(pos), during(KEY.tasks, AT.tasks.yours)(pos)),
  },
];

/** Control point of a thread's quadratic arc: the midpoint, lifted above the higher end. */
export const threadControl = ({ from, to, lift }: ThreadSpec): Vec3 => [
  (from[0] + to[0]) / 2,
  Math.max(from[1], to[1]) + lift,
  (from[2] + to[2]) / 2,
];

export const threadById = (id: string): ThreadSpec => {
  const spec = THREADS.find((thread) => thread.id === id);
  if (!spec) throw new Error(`Unknown thread: ${id}`);
  return spec;
};

/** Point at `t` (0..1) along a thread. */
export const threadPoint = (spec: ThreadSpec, t: number): Vec3 => quadAt(spec.from, threadControl(spec), spec.to, t);

/** 0..1: whether anything is arriving at a phone right now (makes its screen glow). */
export const hubActivity = (pos: number, end: ThreadEnd): number =>
  THREADS.filter((thread) => thread.ends === end).reduce((most, thread) => Math.max(most, thread.pulse(pos)), 0);
