/**
 * Scroll maths for the 3D story. `pos` is scroll progress in section units:
 * 0 = intro, k = the moment stop k's section ends (k = 1..STOP_COUNT; the last stop is the closing).
 * Everything is a pure function of `pos`, so scrubbing works in both directions.
 */

/** Stops of the patient care story; a story with another count passes its own to the functions below. */
export const STOP_COUNT = 11;
/** Camera keys: 0 is the intro overview, 1..STOP_COUNT are the stops. */
export const KEY_COUNT = STOP_COUNT + 1;

/** Part of a section the camera spends gliding in before it settles. */
const GLIDE_IN = 0.45;
/** The camera starts leaving a stop this much before its section ends. */
const GLIDE_LEAD = 0.05;
const HOLD_SPAN = 1 - GLIDE_IN - GLIDE_LEAD;

/** Panel k fades in once its sticky card has finished rising from the bottom edge. */
const PANEL_IN = 0.3;
const PANEL_OUT = 0.02;
/** The opening text hands over to the first stop's panel at this point: one fades out as the other fades in, with no empty moment. */
const INTRO_OUT = 0.15;
export const NO_PANEL = -1;

export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
export const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;
export const smooth = (t: number): number => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};
/** 0 below `start`, 1 above `end`, smooth in between. */
export const ramp = (value: number, start: number, end: number): number => smooth((value - start) / (end - start));

export const toPos = (progress: number, count = STOP_COUNT): number => clamp01(progress) * count;

/** Fractional camera key: holds on integers, eases between them. */
export function cameraKey(pos: number, count = STOP_COUNT): number {
  const base = Math.floor(pos + GLIDE_LEAD);
  const local = pos + GLIDE_LEAD - base;
  return Math.min(count, base + smooth(local / (GLIDE_LEAD + GLIDE_IN)));
}

/** 0..1 while the camera rests on stop `stop` (1-based); drives that stop's events. */
export function eventProgress(pos: number, stop: number): number {
  return clamp01((pos - (stop - 1 + GLIDE_IN)) / HOLD_SPAN);
}

/** 0..1 presence of a stop's extras: fades in on arrival, lingers briefly while the camera leaves. */
export function stopPresence(pos: number, stop: number): number {
  return ramp(pos, stop - 1 + GLIDE_IN * 0.5, stop - 1 + GLIDE_IN) * (1 - ramp(pos, stop, stop + GLIDE_IN * 0.6));
}

/** Which HTML panel is visible: 0 intro, 1..STOP_COUNT a stop, NO_PANEL while the camera travels. */
export function activePanel(pos: number, count = STOP_COUNT): number {
  if (pos < INTRO_OUT) return 0;
  const stop = Math.ceil(pos - PANEL_OUT);
  if (stop < 1 || stop > count) return NO_PANEL;
  return stop === 1 || pos > stop - 1 + PANEL_IN ? stop : NO_PANEL;
}

/** Scroll progress (0..1) between which the camera rests on `key`; the HTML sky holds its colour over the same range. */
export const holdRange = (key: number, count = STOP_COUNT): readonly [number, number] =>
  key === 0 ? [0, 0] : [(key - 1 + GLIDE_IN) / count, (key - GLIDE_LEAD) / count];
