import { ENTERPRISE_TYPES, TYPE_PATHS, type EnterpriseType } from "../config/enterprise";
import { ROUTES, SITE_URL } from "../config/site";

/**
 * The public, indexable pages of the marketing site: the one list behind the static HTML written at build time, the sitemap,
 * the hreflang tags, the language of a page and the paths analytics may report. Anything that is not here is private or
 * does not exist.
 *
 * The address decides the language. Turkish lives at the plain addresses (`/`, `/privacy`, `/kurumsal…`), English under `/en`
 * (`/en`, `/en/privacy`); the pages for organisations keep the English addresses they always had (`/enterprise…`).
 */
export type PageLang = "tr" | "en";
export type LegalNs = "privacy" | "terms" | "kvkk" | "support" | "deleteAccount";

export const EN_PREFIX = "/en";
const ENTRY_TR = "/kurumsal";

/** Where each language version of a page lives; `xDefault` is the English one. */
export interface Alternates {
  tr: string;
  en: string;
  xDefault: string;
}

interface RouteBase {
  /** The page whatever its language: both language versions share it. */
  id: string;
  path: string;
  lang: PageLang;
  alternates: Alternates;
  /** The address search engines are pointed at: the page itself, except where two addresses show the same page. */
  canonical: string;
  isInSitemap: boolean;
  priority: number;
}

export type PublicRoute =
  | (RouteBase & { kind: "home" })
  | (RouteBase & { kind: "legal"; ns: LegalNs })
  | (RouteBase & { kind: "enterprise"; type: EnterpriseType; isEntry: boolean });

const LANGS = ["tr", "en"] as const;
const pair = (tr: string, en: string): Alternates => ({ tr, en, xDefault: en });
/** The English address of a page that has no name of its own in English: `/` → `/en`, `/privacy` → `/en/privacy`. */
const underEn = (path: string): string => (path === ROUTES.home ? EN_PREFIX : `${EN_PREFIX}${path}`);

const LEGAL_ROUTES: readonly (readonly [string, LegalNs, number])[] = [
  [ROUTES.privacy, "privacy", 0.6],
  [ROUTES.terms, "terms", 0.6],
  [ROUTES.kvkk, "kvkk", 0.5],
  [ROUTES.support, "support", 0.5],
  [ROUTES.deleteAccount, "deleteAccount", 0.4],
];

const ENTERPRISE_PRIORITY = 0.7;
const HOME = pair(ROUTES.home, underEn(ROUTES.home));
const ENTRY = pair(ENTRY_TR, ROUTES.enterprise);
const HOME_CARE = pair(TYPE_PATHS.homeCare.tr, TYPE_PATHS.homeCare.en);

const both = (make: (lang: PageLang) => PublicRoute): PublicRoute[] => LANGS.map(make);

export const PUBLIC_ROUTES: readonly PublicRoute[] = [
  ...both((lang) => ({ kind: "home", id: "home", path: HOME[lang], lang, alternates: HOME, canonical: HOME[lang], isInSitemap: true, priority: 1 })),
  /* The general page for organisations shows the home-care page: that one is the canonical address, and only it is in the sitemap. */
  ...both((lang) => ({
    kind: "enterprise",
    type: "homeCare",
    isEntry: true,
    id: "org-entry",
    path: ENTRY[lang],
    lang,
    alternates: HOME_CARE,
    canonical: HOME_CARE[lang],
    isInSitemap: false,
    priority: ENTERPRISE_PRIORITY,
  })),
  ...ENTERPRISE_TYPES.flatMap((type) => {
    const alternates = pair(TYPE_PATHS[type].tr, TYPE_PATHS[type].en);
    return both((lang) => ({ kind: "enterprise", type, isEntry: false, id: `org-${type}`, path: alternates[lang], lang, alternates, canonical: alternates[lang], isInSitemap: true, priority: ENTERPRISE_PRIORITY }));
  }),
  ...LEGAL_ROUTES.flatMap(([path, ns, priority]) => {
    const alternates = pair(path, underEn(path));
    return both((lang) => ({ kind: "legal", ns, id: ns, path: alternates[lang], lang, alternates, canonical: alternates[lang], isInSitemap: true, priority }));
  }),
];

/** `/privacy/` → `/privacy`; the root stays `/`. */
export const normalizePath = (pathname: string): string => pathname.replace(/\/+$/, "") || "/";

export const findPublicRoute = (pathname: string): PublicRoute | null => PUBLIC_ROUTES.find((route) => route.path === normalizePath(pathname)) ?? null;

const isUnderEn = (path: string): boolean => path === EN_PREFIX || path.startsWith(`${EN_PREFIX}/`);

/** The language an address is in: that of its page, and English for anything else under `/en`. */
export function langOfPath(pathname: string): PageLang {
  const path = normalizePath(pathname);
  return findPublicRoute(path)?.lang ?? (isUnderEn(path) ? "en" : "tr");
}

/** The address without its `/en` prefix, which is what the site's pages are matched by: `/en/privacy` → `/privacy`, `/en` → `/`. */
export function stripLang(pathname: string): string {
  const path = normalizePath(pathname);
  return isUnderEn(path) ? path.slice(EN_PREFIX.length) || "/" : path;
}

/**
 * A link's target in the given language: a public page goes to its address in that language, whichever of its addresses
 * `to` names. A query string or hash stays as it is; anything that is not a public page is returned untouched.
 */
export function localizedPath(to: string, lang: PageLang): string {
  const cut = to.search(/[?#]/);
  const rest = cut === -1 ? "" : to.slice(cut);
  const route = findPublicRoute(cut === -1 ? to : to.slice(0, cut));
  if (!route) return to;
  /* The general page for organisations is its own place, though search engines are pointed at the home-care page. */
  return `${route.id === "org-entry" ? ENTRY[lang] : route.alternates[lang]}${rest}`;
}

/** Where the language switch leads from an address: the same page in the other language; an unknown address only gains or loses `/en`. */
export function counterpartPath(pathname: string, lang: PageLang): string {
  if (findPublicRoute(pathname)) return localizedPath(normalizePath(pathname), lang);
  const plain = stripLang(pathname);
  return lang === "en" ? underEn(plain) : plain;
}

/** What names a page whatever its language, so that switching the language is not taken for a change of page. */
export const pageKeyOf = (pathname: string): string => findPublicRoute(pathname)?.id ?? stripLang(pathname);

export const absoluteUrl = (path: string): string => `${SITE_URL}${path}`;

/** The hreflang entries of a page, in the order they are written. */
export const hreflangLinks = (alternates: Alternates): readonly (readonly [string, string])[] => [
  ["tr", absoluteUrl(alternates.tr)],
  ["en", absoluteUrl(alternates.en)],
  ["x-default", absoluteUrl(alternates.xDefault)],
];
