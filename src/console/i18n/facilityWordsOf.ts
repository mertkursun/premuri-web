import type { i18n as I18n } from "i18next";
import { CONSOLE_NS, FACILITY_WORDS_NS } from "./ns";

/** `console` alone, or a list that holds it, gets the facility's words in front; any other namespace is left as it is. */
function withFacilityWords(ns: unknown): unknown {
  if (ns === CONSOLE_NS) return [FACILITY_WORDS_NS, CONSOLE_NS];
  if (Array.isArray(ns) && ns.includes(CONSOLE_NS) && !ns.includes(FACILITY_WORDS_NS)) return ns.flatMap((name: unknown) => (name === CONSOLE_NS ? [FACILITY_WORDS_NS, CONSOLE_NS] : [name]));
  return ns;
}

type LooseFixedT = (lng: unknown, ns: unknown, ...rest: unknown[]) => unknown;

/**
 * The same i18next instance, except that a text of the `console` namespace is looked up in the facility's words first.
 * Nothing is copied or changed in the instance itself: a home care organisation in another tab reads what it always did.
 */
export function facilityWordsOf(i18n: I18n): I18n {
  const base = i18n.getFixedT.bind(i18n) as unknown as LooseFixedT;
  const getFixedT: LooseFixedT = (lng, ns, ...rest) => base(lng, withFacilityWords(ns), ...rest);
  return new Proxy(i18n, {
    get(target, prop) {
      if (prop === "getFixedT") return getFixedT;
      const value: unknown = Reflect.get(target, prop, target);
      return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
    },
  });
}
