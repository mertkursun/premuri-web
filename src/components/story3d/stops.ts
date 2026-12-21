import type { ScreenKey } from "../phone/registry";
import { ApptScreen, CareNotesScreen, TasksScreen, VisitCareScreen } from "./care/screens";
import type { BuildingId } from "./scene/layout";
import type { StoryScreen } from "./storyConfig";

export type StopId = "dose" | "vitals" | "appt" | "visit" | "pharmacy" | "duty" | "late" | "night" | "notes" | "tasks" | "closing";

export interface StoryStop {
  id: StopId;
  /** Coded app screen shown in the phone frame (see docs/SCREEN-PARITY.md). */
  screen: ScreenKey | StoryScreen;
  /** Buildings the static illustration highlights for this stop. */
  focus: readonly BuildingId[];
  isNight: boolean;
}

export const STOPS: readonly StoryStop[] = [
  { id: "dose", screen: "feed", focus: ["gran"], isNight: false },
  { id: "vitals", screen: "vitals", focus: ["gran"], isNight: false },
  { id: "appt", screen: ApptScreen, focus: ["sibling"], isNight: false },
  { id: "visit", screen: VisitCareScreen, focus: ["hospital"], isNight: false },
  { id: "pharmacy", screen: "medPhoto", focus: ["pharmacy"], isNight: false },
  { id: "duty", screen: "duty", focus: ["sibling"], isNight: false },
  { id: "late", screen: "lateDose", focus: ["gran", "sibling"], isNight: false },
  { id: "night", screen: "checkin", focus: ["gran", "sibling", "you"], isNight: true },
  { id: "notes", screen: CareNotesScreen, focus: ["gran"], isNight: true },
  { id: "tasks", screen: TasksScreen, focus: ["gran", "sibling", "you"], isNight: true },
  { id: "closing", screen: "homeCare", focus: ["gran", "sibling", "you"], isNight: true },
];

/** Camera key (1-based; 0 is the intro) of each stop. */
export const KEY: Record<StopId, number> = Object.fromEntries(STOPS.map((stop, index) => [stop.id, index + 1])) as Record<StopId, number>;

/** Sky (and horizon haze) colour per camera key. Intro: --sky-day warmed with 18% --lamp. Dusk and night come from the site tokens. */
/** The dawn the sky passes through when the map returns from the story's night to the hub's morning (see skyRamp.ts): dusk violet, then rose. */
export const DAWN_COLORS = { indigo: "#463a8c", rose: "#eab3ad" } as const;
/** Intro, dose, vitals, appt, visit, pharmacy, duty, late, night, notes, tasks, closing. */
export const SKY_COLORS: readonly string[] = ["#f1e9e4", "#fbeae3", "#f3ecf4", "#eae8fa", "#dbe5ff", "#f6e6d2", "#463a8c", "#2a2668", "#0b0e24", "#0b0e24", "#0a0d20", "#080b1a"];
