import { lazy } from "react";
import type { StoryConfig } from "../storyConfig";
import DialMap from "./DialMap";
import DialPlaceholder from "./DialPlaceholder";
import { DIAL_CHIPS } from "./chips";
import CycleAiScreen from "./screens/CycleAiScreen";
import CycleLogScreen from "./screens/CycleLogScreen";
import CycleModeScreen from "./screens/CycleModeScreen";
import PartnerScreen from "./screens/PartnerScreen";
import { DIAL_NS, DIAL_SKY, DIAL_STOPS, MOMENT, type DialStop } from "./stops";

/** Phone screen per stop. The ones that only this page shows are drawn here and ship with it; the cycle overview comes from the registry. */
const SCREEN: Record<DialStop["id"], DialStop["screen"]> = { entry: CycleLogScreen, mode: CycleModeScreen, pattern: CycleAiScreen, partner: PartnerScreen, ring: "cycle" };
/** three.js loads in its own chunk, only on this page. */
const Canvas = lazy(() => import("./scene/DialCanvas"));

/** The cycle story for the shared story shells: its own opening and five stops, the last of which is the ending. */
export const DIAL_STORY: StoryConfig<DialStop> = {
  ns: DIAL_NS, className: "s3d--dial", stops: DIAL_STOPS.map(({ id, isAi, isNight }) => ({ id, isAi, isNight, screen: SCREEN[id] })), sky: DIAL_SKY, chips: DIAL_CHIPS, Canvas, Placeholder: DialPlaceholder, Map: DialMap,
  /* The AI screen shows its result once the scene's signature has played. */
  phoneMoment: { pattern: MOMENT.summary },
  neverLive: [],
  introAnchor: "cycle",
  /* The last stop is the ending: it carries the store badge and the notes. */
  endings: ["ring"],
};
