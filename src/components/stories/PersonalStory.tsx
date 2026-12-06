import en from "../../i18n/locales/en/storyPersonal.json";
import tr from "../../i18n/locales/tr/storyPersonal.json";
import { registerStoryNs } from "../../i18n/storyNs";
import { PERSONAL_STORY } from "../story3d/personal/personalConfig";
import { PERSONAL_NS } from "../story3d/personal/stops";
import InteriorStory from "./InteriorStory";

registerStoryNs(PERSONAL_NS, { tr, en });

/** Personal health: the thirty-day ring, inside "your" home. Loaded when the story is chosen. */
export default function PersonalStory() {
  return <InteriorStory area="personal" config={PERSONAL_STORY} />;
}
