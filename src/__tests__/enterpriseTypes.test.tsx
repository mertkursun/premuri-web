import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import OrgLine from "../components/enterprise/OrgLine";
import { TYPE_PAGES } from "../components/enterprise/type/typePages";
import OrgBlock from "../components/sections/OrgBlock";
import Pricing from "../components/sections/Pricing";
import { DEMO_READY } from "../config/demoReady";
import { ENTERPRISE_TYPES, TYPE_ORG, TYPE_PATHS, typeOfPath, typePath, type EnterpriseType } from "../config/enterprise";
import { SHOTS } from "../config/enterpriseShots";
import i18n from "../i18n";
import EnterpriseTypePage from "../pages/EnterpriseTypePage";
import homePageSource from "../pages/HomePage.tsx?raw";
import enGeneral from "../i18n/locales/en/enterprise.json";
import enTypes from "../i18n/locales/en/enterpriseTypes.json";
import enHome from "../i18n/locales/en/home.json";
import trGeneral from "../i18n/locales/tr/enterprise.json";
import trTypes from "../i18n/locales/tr/enterpriseTypes.json";
import trHome from "../i18n/locales/tr/home.json";
import { buildSitemap } from "../seo/html";

vi.mock("../config/demoReady", () => ({ DEMO_READY: { homeCare: true, careHome: false, nursingHome: false } }));

/* The sitemap is written at build time from the list of public pages (scripts/prerender.mjs). */
const sitemap = buildSitemap(() => "2027-01-01");

type Tree = { [key: string]: Tree | string | string[] };
const flat = (tree: Tree, prefix = ""): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]): [string, string][] =>
    typeof value === "string" ? [[`${prefix}${key}`, value]] : Array.isArray(value) ? value.map((text, i): [string, string] => [`${prefix}${key}.${i}`, text]) : flat(value, `${prefix}${key}.`));
const ready = DEMO_READY as Record<EnterpriseType, boolean>;
const setReady = (next: Record<EnterpriseType, boolean>): void => void Object.assign(ready, next);
const DEMO = /demosunu/;
const orgType = (): HTMLSelectElement => screen.getByLabelText("Kurum türü", { selector: "select" });

let isInHub = true;
beforeAll(() => {
  class Observer { observe() {} unobserve() {} disconnect() {} }
  Object.assign(globalThis, { IntersectionObserver: Observer, ResizeObserver: globalThis.ResizeObserver ?? Observer });
  Element.prototype.scrollIntoView = () => undefined;
  window.scrollTo = () => undefined;
});
beforeEach(async () => {
  window.matchMedia = ((query: string) => ({ matches: query.includes("min-height") ? isInHub : false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof window.matchMedia;
  vi.stubEnv("VITE_ORG_DEMO_ENTRY", "true");
  vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
  await i18n.changeLanguage("tr");
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  setReady({ homeCare: true, careHome: false, nursingHome: false });
  window.history.replaceState({}, "", "/");
  isInHub = true;
});

describe("the addresses per kind of organisation", () => {
  it("has a Turkish and an English one each", () => {
    expect(TYPE_PATHS).toEqual({
      homeCare: { tr: "/kurumsal/evde-bakim", en: "/enterprise/home-care" },
      careHome: { tr: "/kurumsal/bakim-evi", en: "/enterprise/care-home" },
      nursingHome: { tr: "/kurumsal/huzurevi", en: "/enterprise/nursing-home" },
    });
    expect(typeOfPath("/kurumsal")).toBeNull();
    expect(typeOfPath("/enterprise/other")).toBeNull();
  });

  it.each(ENTERPRISE_TYPES.flatMap((type) => (["tr", "en"] as const).map((lang) => [TYPE_PATHS[type][lang], type] as const)))("opens %s directly", async (path, type) => {
    window.history.replaceState({}, "", path);
    render(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: trTypes[type].hero.title }, { timeout: 5000 })).toBeTruthy();
    expect(document.title).toBe(trTypes[type].meta.title);
    expect(sitemap).toContain(`<loc>https://premuri.app${path}</loc>`);
  });
});

describe("a kind's own page", () => {
  it.each(ENTERPRISE_TYPES)("marks %s in the selector and chooses it in the form", (type) => {
    render(<EnterpriseTypePage type={type} />);
    const links = within(screen.getByRole("navigation", { name: "Kurum türü" })).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(ENTERPRISE_TYPES.map((each) => typePath(each, "tr")));
    expect(links.filter((link) => link.getAttribute("aria-current") === "page").map((link) => link.textContent)).toEqual([trTypes[type].name]);
    expect(orgType().value).toBe(TYPE_ORG[type]);
  });

  it("opens the general address on home care, with the form's kind left to the visitor", () => {
    render(<EnterpriseTypePage type="homeCare" isEntry />);
    expect(orgType().value).toBe("");
    const links = within(screen.getByRole("navigation", { name: "Kurum türü" })).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(ENTERPRISE_TYPES.map((each) => typePath(each, "tr")));
  });

  it("keeps the visitor's own choice after they change it", () => {
    render(<EnterpriseTypePage type="careHome" />);
    fireEvent.change(orgType(), { target: { value: "other" } });
    expect(orgType().value).toBe("other");
  });
});

describe("the demo per kind", () => {
  it("opens with the demo where it is ready", () => {
    render(<EnterpriseTypePage type="homeCare" />);
    expect(screen.getAllByRole("link", { name: "Demoyu aç" })).toHaveLength(3);
    expect(screen.getByRole("link", { name: "Teklif al" }).className).toBe("ent__demo");
  });

  it.each(["careHome", "nursingHome"] as const)("says nothing of a demo for %s until it is ready", (type) => {
    const { container, unmount } = render(<EnterpriseTypePage type={type} />);
    expect(screen.queryByRole("link", { name: DEMO })).toBeNull();
    expect(container.textContent).not.toMatch(/demo/i);
    expect(screen.getByRole("link", { name: "Teklif al" }).className).toBe("ent__cta");
    unmount();
    setReady({ ...ready, [type]: true });
    render(<EnterpriseTypePage type={type} />);
    expect(screen.getAllByRole("link", { name: "Demoyu aç" })).toHaveLength(3);
  });

  it("names home care on the home page until all three are ready", () => {
    const first = render(<OrgBlock />);
    expect(screen.getAllByRole("link", { name: "Evde bakım demosunu aç" })).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Demoyu aç" })).toBeNull();
    first.unmount();
    setReady({ homeCare: true, careHome: true, nursingHome: true });
    render(<OrgBlock />);
    expect(screen.getAllByRole("link", { name: "Demoyu aç" })).toHaveLength(1);
  });
});

describe("the home page", () => {
  it("shows three kinds with a real screen, then the demo and the request", () => {
    window.history.replaceState({}, "", "/");
    render(<OrgBlock />);
    for (const type of ENTERPRISE_TYPES) {
      const { more, cards } = trHome.org;
      expect(screen.getByRole("link", { name: `${more}${cards[type].moreFor}` }).getAttribute("href")).toBe(typePath(type, "tr"));
      expect(screen.getByAltText(cards[type].alt).getAttribute("loading")).toBe("lazy");
    }
    expect(screen.getByRole("link", { name: "Teklif al" }).getAttribute("href")).toBe("/kurumsal#lead");
  });

  it("makes the request the filled button when the build has no demo", () => {
    vi.stubEnv("VITE_ORG_DEMO_ENTRY", "");
    render(<OrgBlock />);
    expect(screen.queryByRole("link", { name: DEMO })).toBeNull();
    expect(screen.getByRole("link", { name: "Teklif al" }).className).toBe("org__btn");
    expect(screen.queryByText(trHome.org.demo.note)).toBeNull();
  });

  it("stands between the family's sections and the plans, which no longer carry the old line", () => {
    const order = [...homePageSource.matchAll(/<(More|TakeDemo|Emergency|Gallery|Trust|OrgBlock|Pricing) \/>/g)].map((match) => match[1]);
    expect(order).toEqual(["More", "TakeDemo", "Emergency", "Gallery", "Trust", "OrgBlock", "Pricing"]);
    render(<Pricing />);
    expect(screen.queryByRole("link", { name: /Kurumlar için/ })).toBeNull();
  });

  it.each([true, false])("draws the one line for organisations once (room in the hub: %s)", (hasRoom) => {
    isInHub = hasRoom;
    window.history.replaceState({}, "", "/");
    const { container } = render(<><OrgLine place="hub" /><OrgLine place="under" /></>);
    expect(container.querySelectorAll(".orgline")).toHaveLength(1);
    expect(container.querySelector(".orglinewrap")?.getAttribute("data-place")).toBe(hasRoom ? "hub" : "under");
    expect(screen.getByRole("link", { name: /Kurumlar için Premuri/ }).getAttribute("href")).toBe("/kurumsal");
  });
});

describe("the copy", () => {
  it("has the same keys in both languages and no empty text", () => {
    expect(flat(trTypes).map(([key]) => key)).toEqual(flat(enTypes).map(([key]) => key));
    expect(flat(trHome.org).map(([key]) => key)).toEqual(flat(enHome.org).map(([key]) => key));
    expect([...flat(trTypes), ...flat(enTypes)].filter(([, text]) => !text.trim())).toEqual([]);
  });

  it("has a text for everything a page is made of", () => {
    for (const type of ENTERPRISE_TYPES) {
      const page = TYPE_PAGES[type];
      const copy = trTypes[type];
      const ids = { day: page.day.map((s) => s.id), shots: page.shots.map((s) => s.id), extras: page.extras.map((s) => s.id), family: page.family.map((s) => s.id), setup: page.setup, faq: page.faq };
      for (const [section, list] of Object.entries(ids)) expect(Object.keys(copy[section as keyof typeof ids]).sort()).toEqual([...list].sort());
    }
    expect(Object.keys(trTypes.alt).sort()).toEqual(Object.keys(SHOTS).sort());
  });

  it("names no price and no day route, and calls people by the kind's own words", () => {
    const all = [...flat(trTypes), ...flat(enTypes), ...flat(trHome.org), ...flat(enHome.org)].map(([, text]) => text);
    expect(all.filter((text) => /[₺$€£]|\b(TL|USD|EUR)\b|gün rotası|ziyaret haritası|day route|visit map|maket/i.test(text))).toEqual([]);
    const facility = [...flat(trTypes.careHome), ...flat(trTypes.nursingHome)].map(([, text]) => text);
    expect(facility.filter((text) => /hasta|bakıcı/i.test(text))).toEqual([]);
    expect(flat(trTypes.homeCare).filter(([, text]) => /\bsakin|bakım personeli/i.test(text))).toEqual([]);
  });

  it("no longer says what the facility module made untrue", () => {
    const general = [...flat(trGeneral), ...flat(enGeneral)].map(([, text]) => text).join("\n");
    expect(general).not.toMatch(/ayrı bir kayıt tutulmaz|klinik ayrıntı göstermez|no separate record|No clinical detail/);
  });
});
