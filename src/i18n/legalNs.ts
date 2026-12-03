import i18n from "./index";

type Loader = () => Promise<{ default: Record<string, unknown> }>;
const loaders = import.meta.glob<{ default: Record<string, unknown> }>("./locales/*/{privacy,terms,kvkk,support,deleteAccount}.json") as Record<string, Loader>;

/** Loads one legal namespace for one language into i18next (no-op when already present). */
export async function loadLegalNs(ns: string, lang: string): Promise<void> {
  if (i18n.hasResourceBundle(lang, ns)) return;
  const load = loaders[`./locales/${lang}/${ns}.json`];
  if (!load) throw new Error(`Missing legal namespace ${lang}/${ns}`);
  const module = await load();
  i18n.addResourceBundle(lang, ns, module.default, true, true);
}
