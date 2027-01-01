import { LEGAL } from "../config/legal";
import { ROUTES, SITE_URL } from "../config/site";
import { pageContent, sharedLabels, type Block, type PageContent } from "./content";
import { absoluteUrl, hreflangLinks, localizedPath, PUBLIC_ROUTES, type PageLang, type PublicRoute } from "./routes";

/** The static HTML of one public page (head tags, structured data, readable body) and the sitemap. Build-time only. */
const OG_LOCALE = { tr: "tr_TR", en: "en_US" } as const;
const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

export const escapeHtml = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The legal texts' inline markup (`**bold**`, `[label](url)`) as HTML; everything else is escaped. Links to the site's own pages stay in the page's language. */
export function richToHtml(text: string, lang: PageLang = "tr"): string {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(((?:\/|https:\/\/|mailto:)[^)\s]*)\)/g, (_whole, label: string, href: string) => `<a href="${href.startsWith("/") ? localizedPath(href, lang) : href}">${label}</a>`);
}

const plain = (text: string): string => text.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

interface Crumb {
  name: string;
  path: string;
}

function breadcrumb(route: PublicRoute, content: PageContent): Crumb[] {
  const home: Crumb = { name: "Premuri", path: localizedPath(ROUTES.home, route.lang) };
  if (route.kind === "home") return [home];
  if (route.kind === "legal") return [home, { name: content.crumb, path: route.path }];
  const entry: Crumb = { name: sharedLabels(route.lang).enterpriseCrumb, path: localizedPath(ROUTES.enterprise, route.lang) };
  return route.isEntry ? [home, entry] : [home, entry, { name: content.crumb, path: route.path }];
}

/** schema.org graph of a page. No ratings and no prices: neither is on the page. */
export function structuredData(route: PublicRoute, content: PageContent = pageContent(route)): Record<string, unknown> {
  const url = absoluteUrl(route.canonical);
  const crumbs = breadcrumb(route, content);
  const graph: Record<string, unknown>[] = [
    { "@type": "Organization", "@id": ORGANIZATION_ID, name: "Premuri", legalName: LEGAL.company, url: `${SITE_URL}/`, logo: `${SITE_URL}/icon-512.png`, email: LEGAL.email },
    { "@type": "WebSite", "@id": WEBSITE_ID, name: "Premuri", url: `${SITE_URL}/`, inLanguage: ["tr", "en"], publisher: { "@id": ORGANIZATION_ID } },
    { "@type": "WebPage", "@id": `${url}#webpage`, url, name: content.title, description: content.description, inLanguage: route.lang, isPartOf: { "@id": WEBSITE_ID } },
  ];
  if (route.kind === "home") {
    graph.push({
      "@type": ["SoftwareApplication", "MobileApplication"],
      name: "Premuri",
      operatingSystem: "iOS, Android",
      applicationCategory: "HealthApplication",
      description: content.description,
      url,
      inLanguage: ["tr", "en"],
      publisher: { "@id": ORGANIZATION_ID },
    });
  }
  if (crumbs.length > 1) {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((crumb, index) => ({ "@type": "ListItem", position: index + 1, name: crumb.name, item: absoluteUrl(crumb.path) })),
    });
  }
  if (content.faq.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: content.faq.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })),
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

/** The tags added to the head of a page: hreflang, structured data and (when set) the Search Console token. */
export function headExtras(route: PublicRoute, verification: string): string {
  const links = hreflangLinks(route.alternates).map(([lang, href]) => `<link rel="alternate" hreflang="${lang}" href="${href}" />`);
  const token = verification ? [`<meta name="google-site-verification" content="${escapeHtml(verification)}" />`] : [];
  /* `<` is escaped so that no text can close the script element. */
  const json = JSON.stringify(structuredData(route)).replace(/</g, "\\u003c");
  return [...token, ...links, `<script type="application/ld+json">${json}</script>`].map((line) => `    ${line}`).join("\n");
}

function blockHtml(block: Block, lang: PageLang): string {
  const heading = block.heading ? `<h2>${escapeHtml(block.heading)}</h2>` : "";
  const paragraphs = (block.paragraphs ?? []).map((text) => `<p>${richToHtml(text, lang)}</p>`).join("");
  const list = block.list ? `<ul>${block.list.map((item) => `<li>${richToHtml(item, lang)}</li>`).join("")}</ul>` : "";
  const table = block.table
    ? `<table><thead><tr>${block.table.head.map((cell) => `<th scope="col">${escapeHtml(cell)}</th>`).join("")}</tr></thead><tbody>${block.table.rows
        .map((row) => `<tr>${row.map((cell) => `<td>${richToHtml(cell, lang)}</td>`).join("")}</tr>`)
        .join("")}</tbody></table>`
    : "";
  return `<section>${heading}${paragraphs}${list}${table}</section>`;
}

/** The page's text as plain HTML: what a crawler or a browser without JavaScript reads. The app replaces it when it starts. */
export function bodyHtml(route: PublicRoute, content: PageContent = pageContent(route)): string {
  const { footer } = sharedLabels(route.lang);
  const links = (
    [
      [ROUTES.home, "Premuri"],
      [ROUTES.enterprise, footer.enterprise],
      [ROUTES.privacy, footer.privacy],
      [ROUTES.terms, footer.terms],
      [ROUTES.kvkk, footer.kvkk],
      [ROUTES.support, footer.support],
      [ROUTES.deleteAccount, footer.deleteAccount],
    ] as const
  ).map(([path, label]) => [localizedPath(path, route.lang), label] as const);
  const eyebrow = content.eyebrow ? `<p>${escapeHtml(content.eyebrow)}</p>` : "";
  const head = `<header>${eyebrow}<h1>${escapeHtml(content.h1)}</h1><p>${richToHtml(content.lead, route.lang)}</p></header>`;
  const nav = `<nav aria-label="${escapeHtml(footer.label)}"><ul>${links.map(([href, label]) => `<li><a href="${href}">${escapeHtml(label)}</a></li>`).join("")}</ul></nav>`;
  return `<div class="prerender" lang="${route.lang}">${head}${content.blocks.map((block) => blockHtml(block, route.lang)).join("")}${nav}</div>`;
}

const setAttr = (html: string, tag: RegExp, value: string): string => {
  if (!tag.test(html)) throw new Error(`index.html has no tag matching ${tag}`);
  return html.replace(tag, (_whole, before: string, after: string) => `${before}${escapeHtml(value)}${after}`);
};
const metaContent = (key: string): RegExp => new RegExp(`(<meta (?:name|property)="${key}" content=")[^"]*(")`);

/** The built index.html rewritten for one public page. */
export function renderPage(template: string, route: PublicRoute, verification = ""): string {
  const content = pageContent(route);
  const url = absoluteUrl(route.canonical);
  const other = route.lang === "tr" ? "en" : "tr";
  const description = plain(content.description);
  const values: readonly (readonly [RegExp, string])[] = [
    [/(<html lang=")[^"]*(")/, route.lang],
    [/(<title>)[^<]*(<\/title>)/, content.title],
    [metaContent("description"), description],
    [metaContent("og:title"), content.title],
    [metaContent("og:description"), description],
    [metaContent("og:url"), url],
    [metaContent("og:locale"), OG_LOCALE[route.lang]],
    [metaContent("og:locale:alternate"), OG_LOCALE[other]],
    [metaContent("twitter:title"), content.title],
    [metaContent("twitter:description"), description],
    [/(<link rel="canonical" href=")[^"]*(")/, url],
  ];
  const head = values.reduce((html, [tag, value]) => setAttr(html, tag, value), template);
  if (!head.includes("</head>") || !head.includes('<div id="root"></div>')) throw new Error("index.html lost its head or its root element");
  return head.replace(/[ \t]*<\/head>/, `${headExtras(route, verification)}\n  </head>`).replace('<div id="root"></div>', `<div id="root">${bodyHtml(route, content)}</div>`);
}

/**
 * The page every address without a file of its own gets (unknown addresses, the console): no page text, no canonical address
 * and no alternates, so nothing of the home page is credited to them. The app sets `noindex` there when it starts.
 */
export function renderShell(template: string): string {
  const titled = setAttr(template, /(<title>)[^<]*(<\/title>)/, "Premuri");
  return titled
    .replace(/\s*<link rel="canonical"[^>]*>/, "")
    .replace(/\s*<meta (?:name="description"|property="og:[a-z:_]+"|name="twitter:[a-z]+")[^>]*>/g, "");
}

/** sitemap.xml: every public page in both languages with its alternates (not the addresses whose canonical is another page). `lastmod` gives the date a page last changed. */
export function buildSitemap(lastmod: (route: PublicRoute) => string): string {
  const urls = PUBLIC_ROUTES.filter((route) => route.isInSitemap).map((route) => {
    const alternates = hreflangLinks(route.alternates).map(([lang, href]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${href}" />`);
    return [`  <url>`, `    <loc>${absoluteUrl(route.path)}</loc>`, `    <lastmod>${lastmod(route)}</lastmod>`, ...alternates, `    <priority>${route.priority.toFixed(1)}</priority>`, `  </url>`].join("\n");
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`;
}
