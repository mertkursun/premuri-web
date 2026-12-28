import type { OrgType } from "../lib/orgLead";
import { DEMO_READY } from "./demoReady";
import { isDemoEntryEnabled } from "./publicEnv";
import { ROUTES } from "./site";

export const ENTERPRISE_TYPES = ["homeCare", "careHome", "nursingHome"] as const;
export type EnterpriseType = (typeof ENTERPRISE_TYPES)[number];
type PageLang = "tr" | "en";

/** Id of the request form's section on every page for organisations. */
export const LEAD_ID = "lead";
export const LEAD_HREF = `${ROUTES.enterprise}#${LEAD_ID}`;

/** The pages per kind of organisation: a Turkish and an English address each, both answering in the visitor's language (as /kurumsal does). */
export const TYPE_PATHS: Readonly<Record<EnterpriseType, Readonly<Record<PageLang, string>>>> = {
  homeCare: { tr: "/kurumsal/evde-bakim", en: "/enterprise/home-care" },
  careHome: { tr: "/kurumsal/bakim-evi", en: "/enterprise/care-home" },
  nursingHome: { tr: "/kurumsal/huzurevi", en: "/enterprise/nursing-home" },
};

/** What the request form holds when it is opened from a kind's own page. */
export const TYPE_ORG: Readonly<Record<EnterpriseType, OrgType>> = { homeCare: "home_care", careHome: "care_home", nursingHome: "nursing_home" };

export const typePath = (type: EnterpriseType, lang: string): string => TYPE_PATHS[type][lang === "en" ? "en" : "tr"];

/** The kind whose page this address is, or null. */
export const typeOfPath = (path: string): EnterpriseType | null => ENTERPRISE_TYPES.find((type) => Object.values(TYPE_PATHS[type]).includes(path)) ?? null;

export type DemoLabel = "cta" | "ctaHomeCare";

/**
 * Which words the way into the demo carries on a page, or null when the page has none: the build's switch is off or the demo does not
 * show that kind yet. Without a kind (home page, general page) the label says what the demo covers.
 */
export function demoLabel(type?: EnterpriseType): DemoLabel | null {
  if (!isDemoEntryEnabled()) return null;
  if (type) return DEMO_READY[type] ? "cta" : null;
  if (ENTERPRISE_TYPES.every((each) => DEMO_READY[each])) return "cta";
  return DEMO_READY.homeCare ? "ctaHomeCare" : null;
}
