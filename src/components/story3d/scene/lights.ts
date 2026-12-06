import { KEY } from "../stops";
import { cameraKey, eventProgress, ramp } from "../timeline";
import type { BuildingId } from "./layout";
import { world } from "./worldState";

/** How lit things are (0..1) at a story position. Night stop: the region is asleep, then wakes along the thread. */

/* Night belongs to the story: on the bare hub map (world.story 0) it is morning whatever the story position. */
export const dusk = (pos: number): number => ramp(cameraKey(pos), KEY.duty - 0.45, KEY.duty + 0.3) * world.story;
const asleep = (pos: number): number => ramp(cameraKey(pos), KEY.duty + 0.35, KEY.duty + 0.9) * world.story;
const wakes = (pos: number, from: number): number => ramp(eventProgress(pos, KEY.night), from, from + 0.1);

/** Moments (0..1 of the night stop): the alert reaches both phones, the sibling calls, the mother answers. */
export const WAKE_AT = { alert: 0.16, call: 0.46, gran: 0.8 } as const;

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
