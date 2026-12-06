import enCycle from "../../i18n/locales/en/storyCycle.json";
import trCycle from "../../i18n/locales/tr/storyCycle.json";
import { registerStoryNs } from "../../i18n/storyNs";
import { DIAL_STORY } from "../story3d/dial/dialConfig";
import { DIAL_NS } from "../story3d/dial/stops";
import "../story3d/personal/personal.css";
import "../story3d/dial/dial.css";
import InteriorStory from "./InteriorStory";

registerStoryNs(DIAL_NS, { tr: trCycle, en: enCycle });

/** The cycle story, on its dial, in its own home. Loaded when it is chosen. */
export default function DialStory() {
  return <InteriorStory area="cycle" config={DIAL_STORY} />;
}
