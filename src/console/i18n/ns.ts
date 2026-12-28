import i18n from "../../i18n";
import en from "../../i18n/locales/en/console.json";
import enAi from "../../i18n/locales/en/consoleAi.json";
import enFacility from "../../i18n/locales/en/consoleFacility.json";
import enSuggest from "../../i18n/locales/en/consoleSuggest.json";
import tr from "../../i18n/locales/tr/console.json";
import trAi from "../../i18n/locales/tr/consoleAi.json";
import trFacility from "../../i18n/locales/tr/consoleFacility.json";
import trSuggest from "../../i18n/locales/tr/consoleSuggest.json";

/** The console's i18next namespace. Registered when the console chunk loads, so the marketing bundle never carries it. */
export const CONSOLE_NS = "console";
/**
 * The words of a care home / nursing home: the same keys as `console`, only where a shared page says "patient" or
 * "carer". Read before `console` while the organisation runs a facility only (see `FacilityWords`); never otherwise.
 */
export const FACILITY_WORDS_NS = "consoleFacility";

/** The words of the console's AI card, briefing and audit readiness page. */
export const AI_NS = "consoleAi";

/** The words of the roster proposal and the incident patterns. */
export const SUGGEST_NS = "consoleSuggest";

export function registerConsoleNs(): void {
  if (!i18n.hasResourceBundle("tr", CONSOLE_NS)) i18n.addResourceBundle("tr", CONSOLE_NS, tr, true, true);
  if (!i18n.hasResourceBundle("en", CONSOLE_NS)) i18n.addResourceBundle("en", CONSOLE_NS, en, true, true);
  if (!i18n.hasResourceBundle("tr", AI_NS)) i18n.addResourceBundle("tr", AI_NS, trAi, true, true);
  if (!i18n.hasResourceBundle("en", AI_NS)) i18n.addResourceBundle("en", AI_NS, enAi, true, true);
  if (!i18n.hasResourceBundle("tr", SUGGEST_NS)) i18n.addResourceBundle("tr", SUGGEST_NS, trSuggest, true, true);
  if (!i18n.hasResourceBundle("en", SUGGEST_NS)) i18n.addResourceBundle("en", SUGGEST_NS, enSuggest, true, true);
  if (!i18n.hasResourceBundle("tr", FACILITY_WORDS_NS)) i18n.addResourceBundle("tr", FACILITY_WORDS_NS, trFacility, true, true);
  if (!i18n.hasResourceBundle("en", FACILITY_WORDS_NS)) i18n.addResourceBundle("en", FACILITY_WORDS_NS, enFacility, true, true);
}
