import enPregnancy from "../../../i18n/locales/en/storyPregnancy.json";
import trPregnancy from "../../../i18n/locales/tr/storyPregnancy.json";
import { registerStoryNs } from "../../../i18n/storyNs";

/** The pregnancy story's copy. Its labels stand on the live map, so the namespace is there as soon as the map is. */
export const PREGNANCY_NS = "storyPregnancy";
registerStoryNs(PREGNANCY_NS, { tr: trPregnancy, en: enPregnancy });
