import type { Vec3 } from "../scene/layout";
import { PITCH, boundsOf, type Bounds } from "../scene/view";
import { eventProgress, holdRange, lerp, ramp } from "../timeline";
import { DIAL_COUNT, dialKey } from "./stops";

/**
 * Pure maths of the cycle dial (no three.js): shared by the 3D scene, the flat SVG, the labels and the camera.
 * The dial faces the camera and leans back a little. Its own terms: `x` to the right, `y` up, `z` out of the face towards the viewer.
 */

const S = Math.SQRT1_2;
/** How far the dial leans back (radians); the camera looks down at 30 degrees, so the face reads almost round. */
export const LEAN = 0.3;
export const DIAL = { centre: 4, plate: 3.45, track: 2.4, band: 0.52, ticks: 2.78, labels: 2.99, dots: 3.23, well: 1.75 } as const;
/** World point of a point on the dial (see the file comment). */
export function onDial(x: number, y: number, z = 0): Vec3 {
  const [up, out] = [y * Math.cos(LEAN) + z * Math.sin(LEAN), z * Math.cos(LEAN) - y * Math.sin(LEAN)];
  return [(x + out) * S, DIAL.centre + up, (out - x) * S];
}
/** Point of the dial at a share of the turn (0 at the top, clockwise, like the app's rings). */
export const around = (share: number, radius: number = DIAL.track): readonly [number, number] =>
  [Math.sin(share * Math.PI * 2) * radius, Math.cos(share * Math.PI * 2) * radius];
export const onRim = (share: number, radius: number = DIAL.track, z = 0.4): Vec3 => onDial(...around(share, radius), z);

/** Value of a per-key list at a story position, eased between keys like the camera. */
export function atKey(values: readonly number[], pos: number): number {
  const key = dialKey(pos);
  const index = Math.min(values.length - 2, Math.floor(key));
  return lerp(values[index], values[index + 1], key - index);
}

export const CYCLE = { days: 28, periodDays: 5, gapShare: 6 / 360, labels: [1, 7, 14, 21, 28] } as const;
/**
 * Days since the story's first cycle began, per camera key: the opening mirrors the app ("9 days to your period"), then day 1 of the
 * next period, day 8 of that cycle (the fertile window is still ahead), day 14 three cycles on, day 26 (the period is near) and day 19 again (the phone's cycle screen shows the same day).
 */
const CYCLE_DAYS_AT: readonly number[] = [19, 29, 36, 126, 138, 159];
/** At the first stop the period's days are logged one after the other while the camera rests there. */
const logged = (pos: number): number => (CYCLE.periodDays - 1) * ramp(eventProgress(pos, 1), 0.2, 0.75) * (1 - ramp(pos, 1, 1.35));
export const cycleDays = (pos: number): number => atKey(CYCLE_DAYS_AT, pos) + logged(pos);
/** Day of the current cycle as a share of the turn. */
export const cycleShare = (pos: number): number => (cycleDays(pos) % CYCLE.days) / CYCLE.days;
/** Whole day of the cycle (0..27) and whether it is a day of the period. */
export const cycleDay = (pos: number): number => Math.round(cycleDays(pos)) % CYCLE.days;
export const isPeriodDay = (day: number): boolean => day >= 1 && day <= CYCLE.periodDays;
/** The number in the middle, as in the app: the day of the period while it lasts, else the days until the next one. */
export const cycleNumeral = (pos: number): number => { const day = cycleDay(pos); return isPeriodDay(day) ? day : CYCLE.days - day; };
/** Finished cycles kept as history rings behind the dial (none at the first entry, three at the pattern), as a running amount. */
export const cyclesKept = (pos: number): number => Math.min(3, Math.max(0, cycleDays(pos) / CYCLE.days - 1.4));
/**
 * Half width of the dashed estimate at the top, as a share of the turn. The app starts with three days either side and narrows it
 * once enough cycles have been measured.
 */
const RANGE_DAYS_AT: readonly number[] = [3, 3, 3, 1, 1, 1];
export const cycleRange = (pos: number): number => atKey(RANGE_DAYS_AT, pos) / CYCLE.days;
/** The lit arc stops short of the dashed estimate, as on the app's ring. */
export const cycleLit = (pos: number): number => Math.min(cycleShare(pos), 1 - cycleRange(pos) - CYCLE.gapShare);
/** Where the "period is near" update leaves the dial (two days before the estimate). */
export const NEAR_SHARE = 26 / CYCLE.days;
/**
 * The estimated fertile window of a 28 day cycle (days 9 to 15), drawn as a dashed arc inside the track: dashed means estimated,
 * as everywhere on the dial. Only the mode stop shows it.
 */
export const FERTILE = { from: 8 / CYCLE.days, to: 15 / CYCLE.days, radius: 1.95 } as const;

const frame = (half: number, low: number = -half, high: number = half): Bounds => boundsOf([onDial(-half, low), onDial(half, low), onDial(-half, high), onDial(half, high)]);
/** Radius of the outermost history ring of the cycle dial. */
export const HISTORY = { first: DIAL.plate + 0.28, step: 0.2 } as const;
const [NEAR, WITH_HISTORY] = [frame(3.72), frame(HISTORY.first + HISTORY.step * 2 + 0.12)];
/** Camera framing per key. One subject: the camera only pushes in or out a little; the dial itself does the moving. */
export const DIAL_BOUNDS: readonly Bounds[] = [frame(3.9), NEAR, NEAR, WITH_HISTORY, WITH_HISTORY, WITH_HISTORY];
export const DIAL_MAX_ZOOM = 110;

/** A story position at which the camera rests on a key: what the flat drawings show for a stop. */
export const restPos = (key: number): number => (key === 0 ? 0 : holdRange(key, DIAL_COUNT)[1] * DIAL_COUNT);
/** The dial is an ellipse on screen: its height over its width (the camera looks down, the dial leans back less than that). */
export const DIAL_SQUASH = Math.cos(PITCH - LEAN);
