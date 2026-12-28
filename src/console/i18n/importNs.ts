import i18n from "../../i18n";
import en from "../../i18n/locales/en/consoleImport.json";
import tr from "../../i18n/locales/tr/consoleImport.json";

/** The texts of the list import. Only the wizard's own chunk calls this, so no other page carries them. */
export const IMPORT_NS = "consoleImport";

export function registerImportNs(): void {
  if (!i18n.hasResourceBundle("tr", IMPORT_NS)) i18n.addResourceBundle("tr", IMPORT_NS, tr, true, true);
  if (!i18n.hasResourceBundle("en", IMPORT_NS)) i18n.addResourceBundle("en", IMPORT_NS, en, true, true);
}
