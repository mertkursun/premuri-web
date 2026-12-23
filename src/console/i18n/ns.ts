import i18n from "../../i18n";
import en from "../../i18n/locales/en/console.json";
import tr from "../../i18n/locales/tr/console.json";

/** The console's i18next namespace. Registered when the console chunk loads, so the marketing bundle never carries it. */
export const CONSOLE_NS = "console";

export function registerConsoleNs(): void {
  if (!i18n.hasResourceBundle("tr", CONSOLE_NS)) i18n.addResourceBundle("tr", CONSOLE_NS, tr, true, true);
  if (!i18n.hasResourceBundle("en", CONSOLE_NS)) i18n.addResourceBundle("en", CONSOLE_NS, en, true, true);
}
