import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import i18n, { isSiteAddress } from "../i18n";
import Footer from "../components/sections/Footer";
import Nav from "../components/sections/Nav";
import enCommon from "../i18n/locales/en/common.json";
import trCommon from "../i18n/locales/tr/common.json";
import { navigate } from "../router/history";

const STORAGE_KEY = "premuri.lang";
const go = (address: string): void => act(() => navigate(address));
const switchLinks = (): HTMLElement[] => within(screen.getByRole("group", { name: /Dil|Language/ })).getAllByRole("link");

beforeEach(() => {
  window.localStorage.removeItem(STORAGE_KEY);
  go("/");
});
afterEach(cleanup);

describe("the language of the site", () => {
  it("follows the address and nothing else: not the browser, not an earlier choice", () => {
    expect(navigator.language.toLowerCase().startsWith("tr")).toBe(false);
    expect(i18n.language).toBe("tr");
    window.localStorage.setItem(STORAGE_KEY, "en");
    go("/privacy");
    expect(i18n.language).toBe("tr");
    go("/en/privacy");
    expect(i18n.language).toBe("en");
    expect(document.documentElement.lang).toBe("en");
    go("/kurumsal/huzurevi");
    expect(i18n.language).toBe("tr");
    go("/enterprise/nursing-home");
    expect(i18n.language).toBe("en");
    expect(window.location.pathname).toBe("/enterprise/nursing-home");
  });

  it("never stores the language on the site (the console's own choice stays as it was)", () => {
    window.localStorage.setItem(STORAGE_KEY, "tr");
    go("/en");
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("tr");
    window.localStorage.removeItem(STORAGE_KEY);
    go("/");
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("leaves the console's addresses to the console", () => {
    expect(isSiteAddress()).toBe(true);
    window.history.replaceState({}, "", "/console/patients");
    expect(isSiteAddress()).toBe(false);
    window.history.replaceState({}, "", "/panel/login");
    expect(isSiteAddress()).toBe(false);
    window.history.replaceState({}, "", "/");
  });

  it("follows Back and Forward", () => {
    go("/en/terms");
    expect(i18n.language).toBe("en");
    act(() => {
      window.history.replaceState({}, "", "/terms");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(i18n.language).toBe("tr");
  });
});

describe("the language switch", () => {
  it("is two links to the same page, one per language", () => {
    go("/privacy");
    render(<Nav hasStory={false} />);
    expect(switchLinks().map((link) => [link.textContent, link.getAttribute("href"), link.getAttribute("hreflang"), link.getAttribute("aria-current")])).toEqual([
      ["TR", "/privacy", "tr", "true"],
      ["EN", "/en/privacy", "en", null],
    ]);
  });

  it("leads to the other language's address, keeps the place on the page and needs no reload", () => {
    go("/kurumsal/evde-bakim#lead");
    render(<Nav hasStory={false} />);
    fireEvent.click(switchLinks()[1]!);
    expect(`${window.location.pathname}${window.location.hash}`).toBe("/enterprise/home-care#lead");
    expect(i18n.language).toBe("en");
    expect(switchLinks().map((link) => link.getAttribute("aria-current"))).toEqual([null, "true"]);
    fireEvent.click(switchLinks()[0]!);
    expect(window.location.pathname).toBe("/kurumsal/evde-bakim");
    expect(i18n.language).toBe("tr");
  });

  it("keeps an open story open", () => {
    go("/");
    act(() => window.history.replaceState({ story: "care" }, "", "/"));
    render(<Nav hasStory />);
    fireEvent.click(switchLinks()[1]!);
    expect(window.location.pathname).toBe("/en");
    expect(window.history.state).toEqual({ story: "care" });
  });

  it("leaves a modified click to the browser", () => {
    go("/");
    render(<Nav hasStory={false} />);
    fireEvent.click(switchLinks()[1]!, { metaKey: true });
    expect(window.location.pathname).toBe("/");
  });
});

describe("links inside the site", () => {
  it.each([
    ["/", trCommon, ["/kurumsal", "/privacy", "/terms", "/kvkk", "/support", "/delete-account"]],
    ["/en/support", enCommon, ["/enterprise", "/en/privacy", "/en/terms", "/en/kvkk", "/en/support", "/en/delete-account"]],
    ["/enterprise/care-home", enCommon, ["/enterprise", "/en/privacy", "/en/terms", "/en/kvkk", "/en/support", "/en/delete-account"]],
  ] as const)("stay in the language of %s", (address, common, expected) => {
    go(address);
    render(<Footer />);
    const links = within(screen.getByRole("navigation", { name: common.footer.label })).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(expected);
  });
});
