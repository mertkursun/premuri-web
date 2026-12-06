import type { SpecStop } from "../storyConfig";
import { cameraKey } from "../timeline";

/** i18n namespace of this story. */
export const PERSONAL_NS = "storyPersonal";

export type PersonalStopId = "box" | "pair" | "vitals" | "lab" | "sos" | "card" | "visit" | "closing";

export interface PersonalStop extends SpecStop<PersonalStopId> {
  /** Day of the month the stop happens on; its tile comes to the front. */
  day: number;
}

export const PERSONAL_STOPS: readonly PersonalStop[] = [
  { id: "box", day: 1, screen: "medPhotoSolo", isNight: false, isAi: true },
  { id: "pair", day: 3, screen: "medPhotoSolo", isNight: false, isAi: true },
  { id: "vitals", day: 9, screen: "vitals", isNight: false, isAi: false },
  { id: "lab", day: 14, screen: "lab", isNight: false, isAi: true },
  { id: "sos", day: 19, screen: "home", isNight: true, isAi: false },
  { id: "card", day: 21, screen: "card", isNight: false, isAi: false },
  { id: "visit", day: 24, screen: "visitSolo", isNight: false, isAi: true },
  { id: "closing", day: 30, screen: "reportSolo", isNight: true, isAi: false },
];

export const PERSONAL_COUNT = PERSONAL_STOPS.length;
/** Fractional camera key of this story (see `cameraKey`). */
export const personalKey = (pos: number): number => cameraKey(pos, PERSONAL_COUNT);

/** Camera key (1-based; 0 is the intro) of each stop. */
export const PERSONAL_KEY = Object.fromEntries(PERSONAL_STOPS.map((stop, index) => [stop.id, index + 1])) as Record<PersonalStopId, number>;

/** Sky colour per camera key: day until the SOS night, a clear morning after it, night again for the closing so the page runs into the dark outro. */
export const PERSONAL_SKY: readonly string[] = ["#eef1ff", "#f1e9f4", "#eef1ff", "#e3ebff", "#f3ecf4", "#0b0e24", "#e6e9fb", "#eef1ff", "#080b1a"];

/** Scroll moments inside a stop (0..1 of its hold) that the scene and the phone share. */
export const MOMENT = {
  /** The interaction warning appears between the two boxes. */
  warning: 0.5,
  /** "İyiyim" is marked one tile after the SOS. */
  okay: 0.58,
  /** The recording becomes a summary. */
  summary: 0.6,
  /** The QR code is read; the card opens on the other phone. */
  scanned: 0.5,
} as const;
