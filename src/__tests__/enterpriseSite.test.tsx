import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Footer from "../components/sections/Footer";
import Nav from "../components/sections/Nav";
import { ENTERPRISE_PATHS, ROUTES } from "../config/site";
import i18n from "../i18n";
import EnterpriseTypePage from "../pages/EnterpriseTypePage";
import demoLinkSource from "../components/enterprise/DemoLink.tsx?raw";
import consolePathsSource from "../console/routes/paths.ts?raw";
import enCommon from "../i18n/locales/en/common.json";
import enPage from "../i18n/locales/en/enterprise.json";
import enTypes from "../i18n/locales/en/enterpriseTypes.json";
import enHome from "../i18n/locales/en/home.json";
import trCommon from "../i18n/locales/tr/common.json";
import trPage from "../i18n/locales/tr/enterprise.json";
import trHome from "../i18n/locales/tr/home.json";

type Tree = { [key: string]: Tree | string };
const keysOf = (tree: Tree, prefix = ""): string[] =>
  Object.entries(tree).flatMap(([key, value]) => (typeof value === "string" ? [`${prefix}${key}`] : keysOf(value, `${prefix}${key}.`)));
const textsOf = (tree: Tree): string[] => Object.values(tree).flatMap((value) => (typeof value === "string" ? [value] : textsOf(value)));
const NAMES = { tr: "Kurumlar için", en: "For organisations" } as const;

beforeAll(() => {
  /* jsdom has neither; the nav's scroll tracking asks for them. */
  class Observer { observe() {} unobserve() {} disconnect() {} }
  Object.assign(globalThis, { IntersectionObserver: globalThis.IntersectionObserver ?? Observer, ResizeObserver: globalThis.ResizeObserver ?? Observer });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("the page for organisations in the site", () => {
  it("answers at /enterprise and /kurumsal", () => {
    expect(ROUTES.enterprise).toBe("/enterprise");
    expect(ENTERPRISE_PATHS).toEqual(["/enterprise", "/kurumsal"]);
  });

  it.each(["tr", "en"] as const)("is linked from the footer in %s", async (lang) => {
    /* The address decides the language, and a link stays in it: /kurumsal from a Turkish page, /enterprise from an English one. */
    window.history.replaceState({}, "", lang === "en" ? "/en" : "/");
    await i18n.changeLanguage(lang);
    render(<Footer />);
    expect(screen.getByRole("link", { name: NAMES[lang] }).getAttribute("href")).toBe(lang === "en" ? "/enterprise" : "/kurumsal");
  });

  it.each(["tr", "en"] as const)("is linked from the header on the hub in %s", async (lang) => {
    window.history.replaceState({}, "", lang === "en" ? "/en" : "/");
    await i18n.changeLanguage(lang);
    render(<Nav hasStory={false} />);
    expect(screen.getByRole("link", { name: NAMES[lang] }).getAttribute("href")).toBe(lang === "en" ? "/enterprise" : "/kurumsal");
  });

  it("stays in the header beside the way out while a story is open", async () => {
    window.history.replaceState({}, "", "/");
    await i18n.changeLanguage("tr");
    render(<Nav hasStory />);
    expect(screen.getByRole("link", { name: NAMES.tr }).hasAttribute("aria-current")).toBe(false);
  });

  it.each(["/enterprise", "/kurumsal", "/kurumsal/huzurevi"])("leads back to individuals on %s, with no way to the map", async (path) => {
    window.history.replaceState({}, "", path);
    await i18n.changeLanguage("tr");
    render(<Nav hasStory={false} />);
    expect(screen.getByRole("link", { name: trCommon.nav.personal }).getAttribute("href")).toBe(path === "/enterprise" ? "/en" : "/");
    expect(screen.queryByRole("link", { name: NAMES.tr })).toBeNull();
    expect(screen.queryByText("Harita")).toBeNull();
  });

  it("keeps the way to the map on the other pages", async () => {
    window.history.replaceState({}, "", "/privacy");
    await i18n.changeLanguage("tr");
    render(<Nav hasStory={false} />);
    expect(screen.getByText("Harita")).toBeTruthy();
    expect(screen.queryByRole("link", { name: trCommon.nav.personal })).toBeNull();
  });
});

describe("the way into the console demo", () => {
  const COPY = {
    tr: { cta: "Demoyu aç", note: "Örnek verilerle çalışır. Kayıt gerekmez; değişiklikler kaydedilmez.", request: "Teklif al" },
    en: { cta: "Open the demo", note: "Runs on sample data. No sign-up needed; changes are not saved.", request: enTypes.common.request },
  } as const;

  it.each(["tr", "en"] as const)("is two plain links to the console's door when the build switches it on, in %s", async (lang) => {
    vi.stubEnv("VITE_ORG_DEMO_ENTRY", "true");
    await i18n.changeLanguage(lang);
    render(<EnterpriseTypePage type="homeCare" isEntry />);
    const links = screen.getAllByRole("link", { name: COPY[lang].cta });
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/console/demo", "/console/demo"]);
    expect(links.map((link) => link.getAttribute("target"))).toEqual([null, null]);
    expect(screen.getAllByText(COPY[lang].note).length).toBeGreaterThan(0);
    /* The demo leads the hero; the request sits beside it. */
    expect(screen.getByRole("link", { name: COPY[lang].request }).getAttribute("href")).toBe("#lead");
  });

  it.each([undefined, "", "false", "TRUE", "1", " true"])("is not drawn when the switch is %j", async (value) => {
    /* Stubbed even when unset: a developer's .env.local may switch the demo on. */
    vi.stubEnv("VITE_ORG_DEMO_ENTRY", value);
    await i18n.changeLanguage("tr");
    render(<EnterpriseTypePage type="homeCare" isEntry />);
    expect(screen.queryByRole("link", { name: COPY.tr.cta })).toBeNull();
    expect(screen.queryAllByText(COPY.tr.note)).toEqual([]);
    expect(screen.getByRole("link", { name: COPY.tr.request }).getAttribute("href")).toBe("#lead");
  });

  it("keeps the Supabase client out of the site: the link and the address list import no service", () => {
    const importsOf = (source: string) => [...source.matchAll(/^import .*$/gm)].map((match) => match[0]);
    expect(importsOf(demoLinkSource).filter((line) => /supabase|services\//i.test(line))).toEqual([]);
    expect(importsOf(demoLinkSource).filter((line) => line.includes("/console/"))).toEqual(['import { DEMO_ENTRY_PATH } from "../../console/routes/paths";']);
    /* Only the pure host helper: it imports the site's constants and nothing else. */
    expect(importsOf(consolePathsSource)).toEqual(['import { consoleBaseFor, currentHost } from "./host";']);
  });
});

describe("the page's copy", () => {
  it("has the same keys in Turkish and English", () => {
    expect(keysOf(trPage).sort()).toEqual(keysOf(enPage).sort());
    expect(keysOf(trCommon).sort()).toEqual(keysOf(enCommon).sort());
    expect(Object.keys(trHome.pricing).sort()).toEqual(Object.keys(enHome.pricing).sort());
  });

  it("has no empty text", () => {
    expect([...textsOf(trPage), ...textsOf(enPage)].filter((text) => text.trim() === "")).toEqual([]);
  });

  it("names no price, in either language", () => {
    const priced = /[₺$€£]|\b(TL|USD|EUR)\b|\d+\s*(lira|dolar|euro)/i;
    expect([...textsOf(trPage), ...textsOf(enPage)].filter((text) => priced.test(text))).toEqual([]);
  });
});
