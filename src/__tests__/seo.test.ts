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
import { counterpartPath, findPublicRoute, langOfPath, localizedPath, PUBLIC_ROUTES, stripLang, type PublicRoute } from "../seo/routes";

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
    const plain = Object.values(ROUTES).filter((path) => path !== ROUTES.enterprise);
    const english = plain.map((path) => (path === "/" ? "/en" : `/en${path}`));
    const expected = [...plain, ...english, ...ENTERPRISE_PATHS, ...ENTERPRISE_TYPES.flatMap((type) => Object.values(TYPE_PATHS[type]))];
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

  it("gives every page a Turkish and an English address; x-default is the English one", () => {
    expect(route("/").alternates).toEqual({ tr: "/", en: "/en", xDefault: "/en" });
    expect(route("/en/privacy").alternates).toEqual({ tr: "/privacy", en: "/en/privacy", xDefault: "/en/privacy" });
    expect(route("/kurumsal/bakim-evi").alternates).toEqual({ tr: "/kurumsal/bakim-evi", en: "/enterprise/care-home", xDefault: "/enterprise/care-home" });
    expect(route("/enterprise/care-home").alternates).toEqual(route("/kurumsal/bakim-evi").alternates);
    for (const each of PUBLIC_ROUTES) {
      expect(each.alternates[each.lang]).toBe(each.canonical);
      expect(PUBLIC_ROUTES.filter((other) => other.id === each.id).map((other) => other.lang).sort()).toEqual(["en", "tr"]);
    }
  });

  it("points the general pages for organisations at the home-care pages and keeps them out of the sitemap", () => {
    expect(route("/kurumsal")).toMatchObject({ canonical: "/kurumsal/evde-bakim", isInSitemap: false, lang: "tr" });
    expect(route("/enterprise")).toMatchObject({ canonical: "/enterprise/home-care", isInSitemap: false, lang: "en" });
    expect(PUBLIC_ROUTES.filter((each) => !each.isInSitemap).map((each) => each.path)).toEqual(["/kurumsal", "/enterprise"]);
  });

  it("reads the language from the address alone", () => {
    expect(["/", "/privacy", "/kurumsal", "/kurumsal/huzurevi", "/no-such-page", "/english", "/entry"].map(langOfPath)).toEqual(Array(7).fill("tr"));
    expect(["/en", "/en/", "/en/privacy", "/enterprise", "/enterprise/care-home", "/en/no-such-page"].map(langOfPath)).toEqual(Array(6).fill("en"));
    expect(["/en", "/en/privacy/", "/enterprise", "/english", "/"].map(stripLang)).toEqual(["/", "/privacy", "/enterprise", "/english", "/"]);
  });

  it("keeps a link in the language of the page, whichever address of the target it names", () => {
    expect(localizedPath("/privacy#site-analytics", "en")).toBe("/en/privacy#site-analytics");
    expect(localizedPath("/en/privacy", "tr")).toBe("/privacy");
    expect(localizedPath("/", "en")).toBe("/en");
    expect(localizedPath("/enterprise#lead", "tr")).toBe("/kurumsal#lead");
    expect(localizedPath("/kurumsal", "en")).toBe("/enterprise");
    expect(localizedPath("/kurumsal/huzurevi?x=1", "en")).toBe("/enterprise/nursing-home?x=1");
    expect(localizedPath("/console/demo", "en")).toBe("/console/demo");
    expect(localizedPath("/card/#TOKEN", "en")).toBe("/card/#TOKEN");
  });

  it("leads the language switch to the same page in the other language", () => {
    expect(counterpartPath("/", "en")).toBe("/en");
    expect(counterpartPath("/en/kvkk/", "tr")).toBe("/kvkk");
    expect(counterpartPath("/enterprise", "tr")).toBe("/kurumsal");
    expect(counterpartPath("/kurumsal/evde-bakim", "en")).toBe("/enterprise/home-care");
    expect(counterpartPath("/no-such-page", "en")).toBe("/en/no-such-page");
    expect(counterpartPath("/en/no-such-page", "tr")).toBe("/no-such-page");
    expect(counterpartPath("/en", "en")).toBe("/en");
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

  it("names the alternates of every page and points the canonical address at the page itself (at the home-care page from the general one)", () => {
    for (const each of PUBLIC_ROUTES) {
      const html = renderPage(template, each);
      expect(html.match(/<link rel="canonical"/g)).toHaveLength(1);
      expect(html).toContain(`<link rel="canonical" href="https://premuri.app${each.canonical}" />`);
      expect(html).toContain(`<meta property="og:url" content="https://premuri.app${each.canonical}" />`);
      expect(html).toContain(`<html lang="${each.lang}">`);
      expect(html).toContain(`<meta property="og:locale" content="${each.lang === "en" ? "en_US" : "tr_TR"}" />`);
      expect(html).toContain(`<link rel="alternate" hreflang="tr" href="https://premuri.app${each.alternates.tr}" />`);
      expect(html).toContain(`<link rel="alternate" hreflang="en" href="https://premuri.app${each.alternates.en}" />`);
      expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="https://premuri.app${each.alternates.xDefault}" />`);
      expect(html.match(/<h1>/g)).toHaveLength(1);
      expect(html).not.toContain("{{");
      expect(html).not.toMatch(/googletagmanager|google-analytics|noindex/);
    }
  });

  it("writes the English pages in English, with links that stay in English", () => {
    const html = renderPage(template, route("/en/privacy"));
    expect(html).toContain(`<title>${enPrivacy.meta.title}</title>`);
    expect(html).toContain(`<h1>${enPrivacy.title}</h1>`);
    expect(html).toContain('<link rel="canonical" href="https://premuri.app/en/privacy" />');
    expect(html).toContain('<a href="/en/kvkk">');
    expect(html).toContain('<a href="/enterprise">');
    expect(html).toContain('<a href="/en">Premuri</a>');
    expect(html).not.toMatch(/<a href="\/(privacy|kvkk|terms|support|kurumsal)[">#]/);
    const turkish = renderPage(template, route("/privacy"));
    expect(turkish).toContain('<a href="/kurumsal">');
    expect(turkish).not.toMatch(/<a href="\/en[/"]/);
    const crumbs = graphOf(renderPage(template, route("/en/kvkk"))).find((node) => node["@type"] === "BreadcrumbList")?.itemListElement as { item: string }[];
    expect(crumbs.map((crumb) => crumb.item)).toEqual(["https://premuri.app/en", "https://premuri.app/en/kvkk"]);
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
    const listed = PUBLIC_ROUTES.filter((each) => each.isInSitemap);
    expect(locs).toEqual(listed.map((each) => `https://premuri.app${each.path}`));
    expect(locs).toHaveLength(PUBLIC_ROUTES.length - 2);
    expect(locs).toContain("https://premuri.app/en/privacy");
    expect(locs).not.toContain("https://premuri.app/kurumsal");
    expect(locs).not.toContain("https://premuri.app/enterprise");
    expect(sitemap.match(/<lastmod>2027-01-01<\/lastmod>/g)).toHaveLength(listed.length);
    expect(sitemap.match(/hreflang="x-default"/g)).toHaveLength(listed.length);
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

  it("points the general page for organisations at the home-care page and follows the language of the address", () => {
    window.history.replaceState({}, "", "/kurumsal");
    applyPageHead({ title: "T", description: "D" });
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://premuri.app/kurumsal/evde-bakim");
    expect(document.head.querySelector('meta[property="og:locale"]')?.getAttribute("content")).toBe("tr_TR");
    window.history.replaceState({}, "", "/en/terms");
    applyPageHead({ title: "T", description: "D" });
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://premuri.app/en/terms");
    expect(document.head.querySelector('meta[property="og:locale"]')?.getAttribute("content")).toBe("en_US");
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
