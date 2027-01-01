import { absoluteUrl, findPublicRoute, hreflangLinks, langOfPath, normalizePath } from "./routes";

/** Keeps the head of the document in step with the page the app shows (the static HTML of each page carries the same tags). */
export interface PageHead {
  title: string;
  description: string;
  /** Pages that must stay out of search results: unknown addresses and the console. */
  noindex?: boolean;
}

/** Sets a meta tag, adding it where the document has none (the app shell carries no description). */
function setMeta(attribute: "name" | "property", key: string, value: string): void {
  const existing = document.head.querySelector(`meta[${attribute}="${key}"]`);
  const meta = existing ?? document.head.appendChild(document.createElement("meta"));
  meta.setAttribute(attribute, key);
  meta.setAttribute("content", value);
}

/** Adds or removes `<meta name="robots" content="noindex, nofollow">`. */
export function setNoIndex(isOn: boolean): void {
  if (!isOn) return void document.head.querySelector('meta[name="robots"]')?.remove();
  setMeta("name", "robots", "noindex, nofollow");
}

function setCanonical(url: string): void {
  const existing = document.head.querySelector('link[rel="canonical"]');
  const link = existing ?? document.head.appendChild(Object.assign(document.createElement("link"), { rel: "canonical" }));
  link.setAttribute("href", url);
}

/** The hreflang alternates of a public page; none anywhere else. */
function setAlternates(pathname: string): void {
  document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((link) => link.remove());
  const route = findPublicRoute(pathname);
  if (!route) return;
  for (const [lang, href] of hreflangLinks(route.alternates)) {
    document.head.appendChild(Object.assign(document.createElement("link"), { rel: "alternate", hreflang: lang, href }));
  }
}

const OG_LOCALE = { tr: "tr_TR", en: "en_US" } as const;

export function applyPageHead({ title, description, noindex = false }: PageHead): void {
  const path = normalizePath(window.location.pathname);
  /* Where two addresses show the same page, the canonical address is the other one (see src/seo/routes.ts). */
  const url = absoluteUrl(findPublicRoute(path)?.canonical ?? path);
  const lang = langOfPath(path);
  document.title = title;
  setMeta("name", "description", description);
  setMeta("property", "og:title", title);
  setMeta("property", "og:description", description);
  setMeta("property", "og:url", url);
  setMeta("property", "og:locale", OG_LOCALE[lang]);
  setMeta("property", "og:locale:alternate", OG_LOCALE[lang === "tr" ? "en" : "tr"]);
  setMeta("name", "twitter:title", title);
  setMeta("name", "twitter:description", description);
  setCanonical(url);
  setAlternates(path);
  setNoIndex(noindex);
}
