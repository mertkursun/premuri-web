import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import Footer from "../components/sections/Footer";
import Nav from "../components/sections/Nav";
import { ENTERPRISE_PATHS, ROUTES } from "../config/site";
import i18n from "../i18n";
import enCommon from "../i18n/locales/en/common.json";
import enPage from "../i18n/locales/en/enterprise.json";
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
afterEach(cleanup);

describe("the page for organisations in the site", () => {
  it("answers at /enterprise and /kurumsal", () => {
    expect(ROUTES.enterprise).toBe("/enterprise");
    expect(ENTERPRISE_PATHS).toEqual(["/enterprise", "/kurumsal"]);
  });

  it.each(["tr", "en"] as const)("is linked from the footer in %s", async (lang) => {
    await i18n.changeLanguage(lang);
    render(<Footer />);
    expect(screen.getByRole("link", { name: NAMES[lang] }).getAttribute("href")).toBe("/enterprise");
  });

  it.each(["tr", "en"] as const)("is linked from the header on the hub in %s", async (lang) => {
    window.history.replaceState({}, "", "/");
    await i18n.changeLanguage(lang);
    render(<Nav hasStory={false} />);
    expect(screen.getByRole("link", { name: NAMES[lang] }).getAttribute("href")).toBe("/enterprise");
  });

  it("leaves the header to the way out while a story is open", async () => {
    window.history.replaceState({}, "", "/");
    await i18n.changeLanguage("tr");
    render(<Nav hasStory />);
    expect(screen.queryByRole("link", { name: NAMES.tr })).toBeNull();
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
