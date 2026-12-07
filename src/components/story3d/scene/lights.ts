import { KEY } from "../stops";
import { cameraKey, eventProgress, ramp } from "../timeline";
import type { BuildingId } from "./layout";
import { world } from "./worldState";

/** How lit things are (0..1) at a story position. Night stop: the region is asleep, then wakes along the thread. */

/* Night belongs to the story: on the bare hub map (world.story 0) it is morning whatever the story position. */
export const dusk = (pos: number): number => ramp(cameraKey(pos), KEY.duty - 0.45, KEY.duty + 0.3) * world.story;
/* The evening stays awake through the late dose; the region falls asleep on the way to the night stop. */
const asleep = (pos: number): number => ramp(cameraKey(pos), KEY.night - 0.65, KEY.night - 0.1) * world.story;
const wakes = (pos: number, from: number): number => ramp(eventProgress(pos, KEY.night), from, from + 0.1);

/** Moments (0..1 of the night stop): the alert reaches both phones, the sibling calls, the mother answers, her neighbour hears she is fine. */
export const WAKE_AT = { alert: 0.16, call: 0.46, gran: 0.76, neighbour: 0.88 } as const;

const sleeper = (wakeAt: number) => (pos: number): number => dusk(pos) * (1 - asleep(pos)) + asleep(pos) * wakes(pos, wakeAt);

export const WINDOW_GLOW: Record<BuildingId, (pos: number) => number> = {
  gran: sleeper(WAKE_AT.gran),
  sibling: sleeper(WAKE_AT.alert),
  you: sleeper(WAKE_AT.alert),
  pharmacy: (pos) => dusk(pos) * (1 - asleep(pos) * 0.6) * 0.6,
  hospital: (pos) => dusk(pos) * 0.9,
};

/** Neighbours keep a few lights on all night, so the three towns stay readable in the dark. */
export const fillerGlow = (pos: number): number => dusk(pos) * (1 - asleep(pos) * 0.5) * 0.55;
/** The mother's neighbour (an emergency contact with a linked account): a neighbour like any other, until the news reaches them. */
export const neighbourGlow = (pos: number): number => Math.max(fillerGlow(pos), asleep(pos) * wakes(pos, WAKE_AT.neighbour));
