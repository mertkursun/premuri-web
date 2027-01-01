import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { LEGAL } from "../config/legal";
import { currentHost, isConsoleHost } from "../console/routes/host";
import { isConsolePath, panelRedirect } from "../console/routes/paths";
import { langOfPath } from "../seo/routes";
import tr from "./locales/tr";
import en from "./locales/en";

export const LANGS = ["tr", "en"] as const;
export type Lang = (typeof LANGS)[number];
const STORAGE_KEY = "premuri.lang";

/**
 * On the marketing site the address decides the language (src/seo/routes.ts): Turkish at the plain addresses, English under
 * `/en` and at `/enterprise…`. Neither the browser's language nor an earlier choice changes that, so a search engine reads
 * each address in its own language. The console keeps the language its user chose.
 */
export function isSiteAddress(): boolean {
  const path = window.location.pathname;
  return !isConsoleHost(currentHost()) && !isConsolePath(path) && panelRedirect(path) === null;
}

function detect(): Lang {
  if (isSiteAddress()) return langOfPath(window.location.pathname);
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === "tr" || stored === "en") return stored;
  return navigator.language.toLowerCase().startsWith("tr") ? "tr" : "en";
}

/** The console remembers the language; the site does not, since there it follows the address. */
export function applyLang(lang: Lang): void {
  document.documentElement.lang = lang;
  if (!isSiteAddress()) window.localStorage.setItem(STORAGE_KEY, lang);
}

void i18n.use(initReactI18next).init({
  resources: { tr, en },
  lng: detect(),
  fallbackLng: "tr",
  defaultNS: "common",
  interpolation: { escapeValue: false, defaultVariables: { ...LEGAL } },
  returnObjects: true,
});

i18n.on("languageChanged", (lng) => applyLang(lng === "en" ? "en" : "tr"));
applyLang(i18n.language === "en" ? "en" : "tr");

export default i18n;
