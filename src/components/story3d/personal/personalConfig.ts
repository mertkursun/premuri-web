import { lazy } from "react";
import type { StoryConfig } from "../storyConfig";
import PersonalPlaceholder from "./PersonalPlaceholder";
import RingMap from "./RingMap";
import { PERSONAL_CHIPS } from "./scene/chips";
import { MOMENT, PERSONAL_NS, PERSONAL_SKY, PERSONAL_STOPS, type PersonalStop } from "./stops";
import "./personal.css";

/** The personal health story for the shared story shells. three.js and the ring scene load in their own chunk, only on this page. */
export const PERSONAL_STORY: StoryConfig<PersonalStop> = {
  ns: PERSONAL_NS,
  className: "s3d--ring",
  stops: PERSONAL_STOPS,
  sky: PERSONAL_SKY,
  chips: PERSONAL_CHIPS,
  Canvas: lazy(() => import("./scene/PersonalCanvas")),
  Placeholder: PersonalPlaceholder,
  Map: RingMap,
  /* These phones wait for a scroll moment before they play their result state, in step with the scene. */
  phoneMoment: { meds: MOMENT.warning, visit: MOMENT.summary },
  /* A settings screen and a detail screen: neither has a result state to play. */
  neverLive: ["checkin", "stock"],
};
