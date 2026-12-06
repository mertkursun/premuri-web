import { lazy } from "react";
import type { StoryConfig } from "../storyConfig";
import BabyPlaceholder from "./BabyPlaceholder";
import RoomMap from "./RoomMap";
import { BABY_CHIPS } from "./scene/chips";
import { BABY_NS, BABY_SKY, BABY_STOPS, MOMENT, type BabyStop } from "./stops";

/** The baby care story for the shared story shells. three.js and the nursery load in their own chunk, only on this page. */
export const BABY_STORY: StoryConfig<BabyStop> = {
  ns: BABY_NS,
  className: "s3d--room",
  stops: BABY_STOPS,
  sky: BABY_SKY,
  chips: BABY_CHIPS,
  Canvas: lazy(() => import("./scene/BabyCanvas")),
  Placeholder: BabyPlaceholder,
  Map: RoomMap,
  /* The voice screen shows the recording until the sentence has been heard; the fever stop shows the logged reading, then the list from the official sources. */
  phoneMoment: { feed: MOMENT.heard, fever: MOMENT.signs },
  neverLive: [],
};
