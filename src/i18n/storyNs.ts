import i18n, { LANGS, type Lang } from "./index";

/** Adds a story's namespace to i18next. Called by the story's page module, so the copy ships in that page's chunk, not in the main one. */
export function registerStoryNs(ns: string, bundles: Record<Lang, Record<string, unknown>>): void {
  LANGS.forEach((lang) => {
    if (!i18n.hasResourceBundle(lang, ns)) i18n.addResourceBundle(lang, ns, bundles[lang]);
  });
}
