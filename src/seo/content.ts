import { LEGAL } from "../config/legal";
import enAreas from "../i18n/locales/en/areas.json";
import enCommon from "../i18n/locales/en/common.json";
import enTypes from "../i18n/locales/en/enterpriseTypes.json";
import enHome from "../i18n/locales/en/home.json";
import trAreas from "../i18n/locales/tr/areas.json";
import trCommon from "../i18n/locales/tr/common.json";
import trTypes from "../i18n/locales/tr/enterpriseTypes.json";
import trHome from "../i18n/locales/tr/home.json";
import type { LegalNs, PageLang, PublicRoute } from "./routes";

/**
 * What the static HTML of a page says, read from the same translation files the running page uses. Build-time only
 * (scripts/prerender.mjs and the tests): it pulls in every legal text, so nothing the browser loads may import it.
 */
export interface Block {
  heading?: string;
  paragraphs?: readonly string[];
  list?: readonly string[];
  table?: { head: readonly string[]; rows: readonly (readonly string[])[] };
}

export interface PageContent {
  title: string;
  description: string;
  eyebrow?: string;
  h1: string;
  lead: string;
  blocks: readonly Block[];
  faq: readonly { q: string; a: string }[];
  /** Name of the page in a breadcrumb trail. */
  crumb: string;
}

interface LegalSection {
  title: string;
  body?: string[];
  list?: string[];
  table?: { head: string[]; rows: string[][] };
  after?: string[];
}
interface LegalFile {
  meta: { title: string; description: string; kicker: string };
  title: string;
  intro: string;
  sections: LegalSection[];
}

const HOME = { tr: trHome, en: enHome };
const AREAS = { tr: trAreas, en: enAreas };
const COMMON = { tr: trCommon, en: enCommon };
const TYPES = { tr: trTypes, en: enTypes };
const legalFiles = import.meta.glob<LegalFile>("../i18n/locales/*/{privacy,terms,kvkk,support,deleteAccount}.json", { eager: true, import: "default" });

/** The `{{company}}` and `{{email}}` of the legal texts, as i18next fills them in. */
const fill = (text: string): string => text.replace(/\{\{(\w+)\}\}/g, (whole, key: string) => (key in LEGAL ? LEGAL[key as keyof typeof LEGAL] : whole));
const titled = (items: Record<string, { title: string; body: string }>): string[] => Object.values(items).map((item) => `**${item.title}** ${item.body}`);

function homeContent(lang: PageLang): PageContent {
  const home = HOME[lang];
  const areas = AREAS[lang];
  const trust = [home.trust.eu, home.trust.ads, home.trust.track, home.trust.consent];
  const plans = [home.pricing.free, home.pricing.plus, home.pricing.pro];
  return {
    title: home.meta.title,
    description: home.meta.description,
    eyebrow: areas.hub.kicker,
    h1: areas.hub.title,
    lead: areas.hub.lead,
    crumb: "Premuri",
    faq: [],
    blocks: [
      { heading: areas.hub.listLabel, list: Object.values(areas.items).map((area) => `**${area.name}** ${area.hook}`) },
      { heading: home.take.title, paragraphs: [home.take.lead] },
      { heading: home.sos.title, paragraphs: [home.sos.lead, home.sos.fine] },
      { heading: home.trust.title, list: trust.map((item) => `**${item.title}** ${item.body}`) },
      { heading: home.org.title, list: Object.values(home.org.cards).map((card) => `**${card.title}** ${card.items.join(" · ")}`) },
      { heading: home.pricing.title, paragraphs: [home.pricing.lead], list: plans.map((plan) => `**${plan.name}** ${plan.for}`) },
      { paragraphs: [COMMON[lang].footer.disclaimer] },
    ],
  };
}

function enterpriseContent(lang: PageLang, type: "homeCare" | "careHome" | "nursingHome"): PageContent {
  const shared = TYPES[lang].common;
  const page = TYPES[lang][type];
  return {
    title: page.meta.title,
    description: page.meta.description,
    eyebrow: page.hero.eyebrow,
    h1: page.hero.title,
    lead: page.hero.lead,
    crumb: page.name,
    faq: Object.values(page.faq),
    blocks: [
      { heading: page.dayTitle, paragraphs: [shared.dayLead], list: titled(page.day) },
      { heading: page.consoleTitle, paragraphs: [shared.consoleLead], list: [...titled(page.shots), ...titled(page.extras)] },
      { heading: page.familyTitle, paragraphs: [page.familyLead], list: titled(page.family) },
      { heading: shared.dataTitle, list: titled(shared.facts) },
      { list: titled(page.setup) },
      ...Object.values(page.faq).map((item): Block => ({ heading: item.q, paragraphs: [item.a] })),
    ],
  };
}

function legalContent(lang: PageLang, ns: LegalNs): PageContent {
  const file = legalFiles[`../i18n/locales/${lang}/${ns}.json`];
  if (!file) throw new Error(`Missing legal text ${lang}/${ns}`);
  return {
    title: file.meta.title,
    description: file.meta.description,
    eyebrow: file.meta.kicker,
    h1: file.title,
    lead: file.intro,
    crumb: file.title,
    faq: [],
    blocks: file.sections.map((section): Block => ({
      heading: section.title,
      paragraphs: [...(section.body ?? []), ...(section.after ?? [])],
      list: section.list,
      table: section.table,
    })),
  };
}

function rawContent(route: PublicRoute): PageContent {
  if (route.kind === "home") return homeContent(route.lang);
  if (route.kind === "legal") return legalContent(route.lang, route.ns);
  return enterpriseContent(route.lang, route.type);
}

const fillBlock = (block: Block): Block => ({
  heading: block.heading === undefined ? undefined : fill(block.heading),
  paragraphs: block.paragraphs?.map(fill),
  list: block.list?.map(fill),
  table: block.table ? { head: block.table.head.map(fill), rows: block.table.rows.map((row) => row.map(fill)) } : undefined,
});

/** The text of a page with the company's name and address filled in wherever a translation asks for them. */
export function pageContent(route: PublicRoute): PageContent {
  const raw = rawContent(route);
  return {
    ...raw,
    title: fill(raw.title),
    description: fill(raw.description),
    h1: fill(raw.h1),
    lead: fill(raw.lead),
    blocks: raw.blocks.map(fillBlock),
    faq: raw.faq.map((item) => ({ q: fill(item.q), a: fill(item.a) })),
  };
}

/** Labels the static pages share: the site's name in a breadcrumb and the links under every page. */
export const sharedLabels = (lang: PageLang) => ({ footer: COMMON[lang].footer, enterpriseCrumb: COMMON[lang].nav.enterprise });
