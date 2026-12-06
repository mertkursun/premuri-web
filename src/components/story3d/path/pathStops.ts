import type { SpecStop } from "../storyConfig";
import ContractionsScreen from "../dial/screens/ContractionsScreen";
import FoodScreen from "../dial/screens/FoodScreen";
import PregnancyTermScreen from "../dial/screens/PregnancyTermScreen";
import ScanScreen from "../dial/screens/ScanScreen";
import { AI_STOPS, NOTE_AT, PATH_STOP_IDS, READ_AT, REGULAR_AT, type PathStopId } from "./moments";

export type PathStop = SpecStop<PathStopId>;
/** Phone screen per stop: they ship with the story. The last one is the pregnancy overview in its due-week variant. */
const SCREEN: Record<PathStopId, PathStop["screen"]> = { food: FoodScreen, scan: ScanScreen, counters: ContractionsScreen, closing: PregnancyTermScreen };
/** The four stops of the pregnancy story, on the daylight map. */
export const PATH_STOPS: readonly PathStop[] = PATH_STOP_IDS.map((id) => ({ id, screen: SCREEN[id], isNight: false, isAi: AI_STOPS.includes(id) }));
/** Share of a stop's hold after which its phone plays its result: the AI screens after the answer, the timer once the contractions are regular. */
export const PHONE_AT: Partial<Record<PathStopId, number>> = { food: NOTE_AT, scan: READ_AT, counters: REGULAR_AT };
