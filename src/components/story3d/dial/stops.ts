import type { SpecStop } from "../storyConfig";
import { cameraKey, eventProgress, stopPresence } from "../timeline";

/** i18n namespace of the cycle story. The phone screens of the cycle and pregnancy stories keep their strings in it (`screen.*`). */
export const DIAL_NS = "storyCycle";

export type DialStopId = "entry" | "mode" | "pattern" | "partner" | "ring";
export type DialStop = SpecStop<DialStopId>;
/** A stop without its phone screen: all the scene, the labels and the flat drawing need. The screens are attached in `dialConfig`. */
export type DialMoment = Omit<DialStop, "screen">;

const stop = (id: DialStopId, isAi: boolean): DialMoment => ({ id, isAi, isNight: true });
/** The five stops of the cycle story, on its dial: the stage first, then the first entry, as the app sets tracking up. */
export const DIAL_STOPS: readonly DialMoment[] = [stop("mode", false), stop("entry", false), stop("pattern", true), stop("partner", false), stop("ring", false)];
export const DIAL_COUNT = DIAL_STOPS.length;
/** Fractional camera key (see `cameraKey`). */
export const dialKey = (pos: number): number => cameraKey(pos, DIAL_COUNT);
/** Camera key (1-based; 0 is the opening) of each stop. */
export const DIAL_KEY = Object.fromEntries(DIAL_STOPS.map((item, index) => [item.id, index + 1])) as Record<DialStopId, number>;

/** Background per camera key: one calm hue per stop. */
export const DIAL_SKY: readonly string[] = ["#141a40", "#151d48", "#181c4c", "#1c1b4c", "#231b49", "#161c44"];

/** Scroll moments inside a stop (0..1 of its hold) that the scene and the phone share. */
export const MOMENT = {
  /** The summary of the cycle has been written. */
  summary: 0.55,
  /** The estimated fertile window has been drawn on the dial. */
  window: 0.62,
} as const;

/** Presence (0..1) of a stop's extras. */
export const presenceOf = (id: DialStopId, pos: number): number => stopPresence(pos, DIAL_KEY[id]);
/** Progress (0..1) of a stop's hold. */
export const eventOf = (id: DialStopId, pos: number): number => eventProgress(pos, DIAL_KEY[id]);
