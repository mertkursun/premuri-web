import en from "../../i18n/locales/en/storyBaby.json";
import tr from "../../i18n/locales/tr/storyBaby.json";
import { registerStoryNs } from "../../i18n/storyNs";
import { BABY_STORY } from "../story3d/baby/babyConfig";
import { BABY_NS } from "../story3d/baby/stops";
import "../story3d/personal/personal.css";
import "../story3d/baby/baby.css";
import InteriorStory from "./InteriorStory";

registerStoryNs(BABY_NS, { tr, en });

/** Baby care: the nursery (a night, then a year), inside the baby home. Loaded when the story is chosen. */
export default function BabyStory() {
  return <InteriorStory area="baby" config={BABY_STORY} />;
}
