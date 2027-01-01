import { afterEach, describe, expect, it } from "vitest";
import template from "../../index.html?raw";
import robots from "../../public/robots.txt?raw";
import blueprint from "../../render.yaml?raw";
import { ENTERPRISE_TYPES, TYPE_PATHS } from "../config/enterprise";
import { ENTERPRISE_PATHS, RETIRED_PATHS, ROUTES } from "../config/site";
import trTypes from "../i18n/locales/tr/enterpriseTypes.json";
import enTypes from "../i18n/locales/en/enterpriseTypes.json";
import trPrivacy from "../i18n/locales/tr/privacy.json";
import enPrivacy from "../i18n/locales/en/privacy.json";
import { pageContent } from "../seo/content";
import { applyPageHead, setNoIndex } from "../seo/head";
import { buildSitemap, renderPage, renderShell, richToHtml, structuredData } from "../seo/html";
import { findPublicRoute, PUBLIC_ROUTES, type PublicRoute } from "../seo/routes";

const PRIVATE = ["/card", "/ack", "/join", "/c", "/i", "/dpa", "/console", "/panel"];
const route = (path: string): PublicRoute => {
  const found = findPublicRoute(path);
  if (!found) throw new Error(`no public route ${path}`);
  return found;
};
const graphOf = (html: string): Record<string, unknown>[] => {
  const json = /<script type="application\/ld\+json">(.+?)<\/script>/s.exec(html)?.[1];
  return (JSON.parse(json ?? "{}") as { "@graph": Record<string, unknown>[] })["@graph"];
};
const types = (graph: Record<string, unknown>[]): string[] => graph.flatMap((node) => node["@type"] as string | string[]);

describe("the list of public pages", () => {
  it("holds every page the site routes to, once", () => {
    const expected = [...Object.values(ROUTES), ...ENTERPRISE_PATHS, ...ENTERPRISE_TYPES.flatMap((type) => Object.values(TYPE_PATHS[type]))];
    const paths = PUBLIC_ROUTES.map((each) => each.path);
    expect([...paths].sort()).toEqual([...new Set(expected)].sort());
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("holds no private, tokened or retired address", () => {
    for (const { path } of PUBLIC_ROUTES) {
      expect(PRIVATE.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))).toBe(false);
      expect(RETIRED_PATHS).not.toContain(path);
    }
  });

  it("pairs the Turkish and English addresses of the pages for organisations; the rest serve both languages at one address", () => {
    expect(route("/kurumsal/bakim-evi").alternates).toEqual({ tr: "/kurumsal/bakim-evi", en: "/enterprise/care-home", xDefault: "/enterprise/care-home" });
    expect(route("/enterprise/care-home").alternates).toEqual(route("/kurumsal/bakim-evi").alternates);
    expect(route("/privacy").alternates).toEqual({ tr: "/privacy", en: "/privacy", xDefault: "/privacy" });
  });
});

describe("the static HTML of a page", () => {
  it("carries the page's own title, description, canonical address and language", () => {
    const html = renderPage(template, route("/kurumsal/evde-bakim"));
    expect(html).toContain('<html lang="tr">');
    expect(html).toContain(`<title>${trTypes.homeCare.meta.title}</title>`);
    expect(html).toContain('<link rel="canonical" href="https://premuri.app/kurumsal/evde-bakim" />');
    expect(html).toContain('<meta property="og:url" content="https://premuri.app/kurumsal/evde-bakim" />');
    expect(html).toContain('<meta property="og:locale" content="tr_TR" />');
    expect(html).toContain(`<h1>${trTypes.homeCare.hero.title}</h1>`);
    const english = renderPage(template, route("/enterprise/home-care"));
    expect(english).toContain('<html lang="en">');
    expect(english).toContain(`<title>${enTypes.homeCare.meta.title}</title>`);
    expect(english).toContain('<meta property="og:locale" content="en_US" />');
  });

  it("names the alternates of every page and points the canonical address at the page itself", () => {
    for (const each of PUBLIC_ROUTES) {
      const html = renderPage(template, each);
      expect(html.match(/<link rel="canonical"/g)).toHaveLength(1);
      expect(html).toContain(`<link rel="canonical" href="https://premuri.app${each.path}" />`);
      expect(html).toContain(`<link rel="alternate" hreflang="tr" href="https://premuri.app${each.alternates.tr}" />`);
      expect(html).toContain(`<link rel="alternate" hreflang="en" href="https://premuri.app${each.alternates.en}" />`);
      expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="https://premuri.app${each.alternates.xDefault}" />`);
      expect(html.match(/<h1>/g)).toHaveLength(1);
      expect(html).not.toContain("{{");
      expect(html).not.toMatch(/googletagmanager|google-analytics|noindex/);
    }
  });

  it("describes the organisation, the site and the app on the home page, without ratings or prices", () => {
    const html = renderPage(template, route("/"));
    const graph = graphOf(html);
    expect(types(graph)).toEqual(["Organization", "WebSite", "WebPage", "SoftwareApplication", "MobileApplication"]);
    expect(JSON.stringify(graph)).not.toMatch(/aggregateRating|"price"|review/i);
  });

  it("adds a breadcrumb to the other pages and the questions only where the page has them", () => {
    const kind = graphOf(renderPage(template, route("/kurumsal/huzurevi")));
    expect(types(kind)).toEqual(["Organization", "WebSite", "WebPage", "BreadcrumbList", "FAQPage"]);
    const crumbs = kind.find((node) => node["@type"] === "BreadcrumbList")?.itemListElement as { item: string }[];
    expect(crumbs.map((crumb) => crumb.item)).toEqual(["https://premuri.app/", "https://premuri.app/kurumsal", "https://premuri.app/kurumsal/huzurevi"]);
    const questions = kind.find((node) => node["@type"] === "FAQPage")?.mainEntity as { name: string }[];
    expect(questions.map((question) => question.name)).toEqual(Object.values(trTypes.nursingHome.faq).map((item) => item.q));
    expect(types(graphOf(renderPage(template, route("/privacy"))))).toEqual(["Organization", "WebSite", "WebPage", "BreadcrumbList"]);
  });

  it("writes the whole legal text, in the page's language", () => {
    const html = renderPage(template, route("/privacy"));
    for (const section of trPrivacy.sections) expect(html).toContain(`<h2>${section.title.replace(/&/g, "&amp;")}</h2>`);
    expect(pageContent(route("/privacy")).blocks).toHaveLength(trPrivacy.sections.length);
  });

  it("escapes text and keeps only safe links", () => {
    expect(richToHtml('<img src=x onerror="1"> **bold** [Gizlilik](/privacy) [x](javascript:alert(1))')).toBe(
      '&lt;img src=x onerror=&quot;1&quot;&gt; <strong>bold</strong> <a href="/privacy">Gizlilik</a> [x](javascript:alert(1))',
    );
    expect(JSON.stringify(structuredData(route("/")))).toContain("Premuri");
  });

  it("writes the Search Console token only when there is one", () => {
    expect(renderPage(template, route("/"))).not.toContain("google-site-verification");
    expect(renderPage(template, route("/"), "abcDEF123_-456")).toContain('<meta name="google-site-verification" content="abcDEF123_-456" />');
  });

  it("leaves the shell for every other address without page text, canonical address or alternates", () => {
    const shell = renderShell(template);
    expect(shell).toContain("<title>Premuri</title>");
    expect(shell).toContain('<div id="root"></div>');
    expect(shell).not.toMatch(/rel="canonical"|hreflang|og:url|name="description"|ld\+json/);
  });
});

describe("the privacy policy", () => {
  it.each([["tr", trPrivacy], ["en", enPrivacy]] as const)("explains the site's analytics cookies in %s, where the consent bar links", (_lang, file) => {
    const section = file.sections.find((each) => each.id === "site-analytics");
    expect(section?.body?.join(" ")).toMatch(/Google Analytics/);
    expect(section?.body?.join(" ")).toMatch(/_ga/);
  });
});

describe("sitemap, robots and the hosting rules", () => {
  const sitemap = buildSitemap(() => "2027-01-01");

  it("lists every public page with its alternates and nothing private", () => {
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    expect(locs).toEqual(PUBLIC_ROUTES.map((each) => `https://premuri.app${each.path}`));
    expect(sitemap.match(/<lastmod>2027-01-01<\/lastmod>/g)).toHaveLength(PUBLIC_ROUTES.length);
    expect(sitemap.match(/hreflang="x-default"/g)).toHaveLength(PUBLIC_ROUTES.length);
    for (const prefix of PRIVATE) expect(sitemap).not.toContain(`premuri.app${prefix}/`);
  });

  it("keeps crawlers out of the private addresses and names the sitemap", () => {
    for (const prefix of PRIVATE) expect(robots).toContain(`Disallow: ${prefix}/`);
    expect(robots).toContain("Sitemap: https://premuri.app/sitemap.xml");
    for (const { path } of PUBLIC_ROUTES) expect(robots).not.toContain(`Disallow: ${path}\n`);
  });

  it("serves every public page from its own file and everything else from the shell", () => {
    for (const { path } of PUBLIC_ROUTES.filter((each) => each.path !== "/")) {
      expect(blueprint).toContain(`source: ${path}\n        destination: ${path}/index.html`);
    }
    expect(blueprint.indexOf("destination: /shell.html")).toBeGreaterThan(blueprint.lastIndexOf("/index.html"));
  });

  it.each(["/card/*", "/ack/*", "/join/*", "/c/*", "/i/*", "/console/*", "/panel/*", "/dpa/*", "/shell.html"])("sends noindex for %s", (path) => {
    expect(blueprint).toMatch(new RegExp(`- path: ${path.replace(/[*.]/g, "\\$&")}\\s+name: X-Robots-Tag\\s+value: noindex, nofollow`));
  });
});

describe("the head of the running page", () => {
  afterEach(() => {
    setNoIndex(false);
    window.history.replaceState({}, "", "/");
  });

  it("follows the page: title, canonical address, alternates", () => {
    window.history.replaceState({}, "", "/enterprise/care-home/?x=1#lead");
    applyPageHead({ title: "T", description: "D" });
    expect(document.title).toBe("T");
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://premuri.app/enterprise/care-home");
    const alternates = [...document.head.querySelectorAll('link[rel="alternate"][hreflang]')].map((link) => [link.getAttribute("hreflang"), link.getAttribute("href")]);
    expect(alternates).toEqual([["tr", "https://premuri.app/kurumsal/bakim-evi"], ["en", "https://premuri.app/enterprise/care-home"], ["x-default", "https://premuri.app/enterprise/care-home"]]);
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });

  it("marks an unknown address noindex and names no alternates for it", () => {
    window.history.replaceState({}, "", "/no-such-page");
    applyPageHead({ title: "T", description: "D", noindex: true });
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex, nofollow");
    expect(document.head.querySelectorAll('link[rel="alternate"][hreflang]')).toHaveLength(0);
    applyPageHead({ title: "T", description: "D" });
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });
});
