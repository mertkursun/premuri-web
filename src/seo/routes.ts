import { ENTERPRISE_TYPES, TYPE_PATHS, type EnterpriseType } from "../config/enterprise";
import { ROUTES, SITE_URL } from "../config/site";

/**
 * The public, indexable pages of the marketing site: the one list behind the static HTML written at build time, the sitemap,
 * the hreflang tags and the paths analytics may report. Anything that is not here is private or does not exist.
 */
export type PageLang = "tr" | "en";
export type LegalNs = "privacy" | "terms" | "kvkk" | "support" | "deleteAccount";

/** Where each language version of a page lives. Pages with one address serve both languages there. */
export interface Alternates {
  tr: string;
  en: string;
  xDefault: string;
}

interface RouteBase {
  path: string;
  /** Language of the static HTML written for this address (the running page follows the visitor's language). */
  lang: PageLang;
  alternates: Alternates;
  priority: number;
}

export type PublicRoute =
  | (RouteBase & { kind: "home" })
  | (RouteBase & { kind: "legal"; ns: LegalNs })
  | (RouteBase & { kind: "enterprise"; type: EnterpriseType; isEntry: boolean });

const same = (path: string): Alternates => ({ tr: path, en: path, xDefault: path });
const pair = (tr: string, en: string): Alternates => ({ tr, en, xDefault: en });

const LEGAL_ROUTES: readonly (readonly [string, LegalNs, number])[] = [
  [ROUTES.privacy, "privacy", 0.6],
  [ROUTES.terms, "terms", 0.6],
  [ROUTES.kvkk, "kvkk", 0.5],
  [ROUTES.support, "support", 0.5],
  [ROUTES.deleteAccount, "deleteAccount", 0.4],
];

const ENTRY = pair("/kurumsal", ROUTES.enterprise);
const ENTERPRISE_PRIORITY = 0.7;

export const PUBLIC_ROUTES: readonly PublicRoute[] = [
  { kind: "home", path: ROUTES.home, lang: "tr", alternates: same(ROUTES.home), priority: 1 },
  ...(["tr", "en"] as const).map((lang): PublicRoute => ({ kind: "enterprise", type: "homeCare", isEntry: true, path: ENTRY[lang], lang, alternates: ENTRY, priority: ENTERPRISE_PRIORITY })),
  ...ENTERPRISE_TYPES.flatMap((type) =>
    (["tr", "en"] as const).map((lang): PublicRoute => ({
      kind: "enterprise",
      type,
      isEntry: false,
      path: TYPE_PATHS[type][lang],
      lang,
      alternates: pair(TYPE_PATHS[type].tr, TYPE_PATHS[type].en),
      priority: ENTERPRISE_PRIORITY,
    })),
  ),
  ...LEGAL_ROUTES.map(([path, ns, priority]): PublicRoute => ({ kind: "legal", ns, path, lang: "tr", alternates: same(path), priority })),
];

/** `/privacy/` → `/privacy`; the root stays `/`. */
export const normalizePath = (pathname: string): string => pathname.replace(/\/+$/, "") || "/";

export const findPublicRoute = (pathname: string): PublicRoute | null => PUBLIC_ROUTES.find((route) => route.path === normalizePath(pathname)) ?? null;

export const absoluteUrl = (path: string): string => `${SITE_URL}${path}`;

/** The hreflang entries of a page, in the order they are written. */
export const hreflangLinks = (alternates: Alternates): readonly (readonly [string, string])[] => [
  ["tr", absoluteUrl(alternates.tr)],
  ["en", absoluteUrl(alternates.en)],
  ["x-default", absoluteUrl(alternates.xDefault)],
];
