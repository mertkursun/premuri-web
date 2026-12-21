import type { SpecStop } from "../storyConfig";
import { cameraKey } from "../timeline";
import { BabySolidScreen, BabyTasksScreen, BabyVisitScreen } from "./babyScreens";

/** i18n namespace of this story. */
export const BABY_NS = "storyBaby";

export type BabyStopId =
  | "feed" | "sleep" | "handover" | "grandma" | "tasks" | "fever" | "vaccine" | "growth" | "prep" | "visit" | "solids" | "closing";

export type BabyStop = SpecStop<BabyStopId>;

/** One night and the day after it (the first five stops), a later night with a fever, then months: the vaccine card, the growth curve, the check-up and the first bowl, a year on. */
export const BABY_STOPS: readonly BabyStop[] = [
  { id: "feed", screen: "babyVoice", isNight: true, isAi: true },
  { id: "sleep", screen: "babyLogNight", isNight: true, isAi: false },
  { id: "handover", screen: "babyLogMorning", isNight: false, isAi: false },
  { id: "grandma", screen: "babyLogNoon", isNight: false, isAi: false },
  { id: "tasks", screen: BabyTasksScreen, isNight: false, isAi: false },
  { id: "fever", screen: "babyFever", isNight: true, isAi: false },
  { id: "vaccine", screen: "vaccines", isNight: false, isAi: true },
  { id: "growth", screen: "growth", isNight: false, isAi: false },
  { id: "prep", screen: "babyPrep", isNight: false, isAi: false },
  { id: "visit", screen: BabyVisitScreen, isNight: false, isAi: true },
  { id: "solids", screen: BabySolidScreen, isNight: false, isAi: false },
  { id: "closing", screen: "babyLog", isNight: true, isAi: false },
];

export const BABY_COUNT = BABY_STOPS.length;
/** Fractional camera key of this story (see `cameraKey`). */
export const babyKey = (pos: number): number => cameraKey(pos, BABY_COUNT);

/** Camera key (1-based; 0 is the intro) of each stop. */
export const BABY_KEY = Object.fromEntries(BABY_STOPS.map((stop, index) => [stop.id, index + 1])) as Record<BabyStopId, number>;

/** Sky colour behind the room per camera key: evening, the night, dawn, noon, afternoon, the fever night, the seasons, a lamp-lit evening a year on. */
export const BABY_SKY: readonly string[] = ["#f6ecf1", "#151936", "#0c0f24", "#fbeedd", "#eef3ff", "#f4f0fb", "#10142e", "#f7efe4", "#eef1f8", "#f3f1e6", "#eef3f6", "#f6f3e8", "#0a0d20"];

/** Scroll moments inside a stop (0..1 of its hold) that the scene and the phone share. */
export const MOMENT = {
  /** The spoken sentence has become a row to check. */
  heard: 0.55,
  /** The vaccine card has been read; the calendar starts to fill. */
  read: 0.55,
  /** The reading is in the log; the list from the official sources opens. */
  signs: 0.5,
  /** The visit's recording has stopped; the summary is written from it. */
  summary: 0.5,
  /** The new task has been assigned and lands on the list. */
  assigned: 0.45,
} as const;
