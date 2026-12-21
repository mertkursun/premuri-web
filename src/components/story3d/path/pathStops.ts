import type { SpecStop } from "../storyConfig";
import FoodScreen from "../dial/screens/FoodScreen";
import ScanScreen from "../dial/screens/ScanScreen";
import { AI_STOPS, COUNTED_AT, NOTE_AT, PATH_STOP_IDS, READ_AT, SENT_AT, type PathStopId } from "./moments";
import BagScreen from "./screens/BagScreen";
import BellyScreen from "./screens/BellyScreen";
import CheckupsScreen from "./screens/CheckupsScreen";
import DangerScreen from "./screens/DangerScreen";
import DatingScreen from "./screens/DatingScreen";
import DevelopmentScreen from "./screens/DevelopmentScreen";
import KicksScreen from "./screens/KicksScreen";
import LaborScreen from "./screens/LaborScreen";
import MoodScreen from "./screens/MoodScreen";
import PostpartumScreen from "./screens/PostpartumScreen";

export type PathStop = SpecStop<PathStopId>;
/** Phone screen per stop: they ship with the story. The last one is the app's after-the-birth screen. */
const SCREEN: Record<PathStopId, PathStop["screen"]> = {
  start: DatingScreen, week: DevelopmentScreen, checkups: CheckupsScreen, food: FoodScreen, photo: BellyScreen, scan: ScanScreen,
  kicks: KicksScreen, call: DangerScreen, mind: MoodScreen, bag: BagScreen, labor: LaborScreen, closing: PostpartumScreen,
};
/** The twelve stops of the pregnancy story, on the daylight map. */
export const PATH_STOPS: readonly PathStop[] = PATH_STOP_IDS.map((id) => ({ id, screen: SCREEN[id], isNight: false, isAi: AI_STOPS.includes(id) }));
/** Share of a stop's hold after which its phone plays its result: the AI screens after the answer, the counter once ten movements are in, the labour screen once the news is sent. */
export const PHONE_AT: Partial<Record<PathStopId, number>> = { food: NOTE_AT, scan: READ_AT, kicks: COUNTED_AT, labor: SENT_AT };
