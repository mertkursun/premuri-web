import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import i18n from "../i18n";
import LangHint, { HINT_DISMISSED_KEY } from "../components/langhint/LangHint";
import { navigate } from "../router/history";
import { bodyHtml } from "../seo/html";
import { PUBLIC_ROUTES } from "../seo/routes";

const EN = "This page is also available in English";
const TR = "Bu sayfanın Türkçesi de var";
const go = (address: string): void => act(() => navigate(address));
const browser = (...languages: string[]): void => {
  Object.defineProperty(navigator, "languages", { value: languages, configurable: true });
};
const hint = (): HTMLElement | null => document.querySelector(".langhint");

beforeEach(() => {
  window.sessionStorage.removeItem(HINT_DISMISSED_KEY);
  browser("en-US", "en");
  go("/");
});
afterEach(cleanup);

describe("the hint at the other language", () => {
  it.each([
    ["/", "/en"],
    ["/privacy", "/en/privacy"],
    ["/delete-account", "/en/delete-account"],
    ["/kurumsal/huzurevi", "/enterprise/nursing-home"],
    ["/kurumsal", "/enterprise"],
  ])("offers English, in English, on the Turkish page %s to a browser that does not ask for Turkish", (address, target) => {
    go(address);
    render(<LangHint />);
    const link = screen.getByRole("link", { name: EN });
    expect(link.getAttribute("href")).toBe(target);
    expect(link.getAttribute("hreflang")).toBe("en");
    expect(hint()?.getAttribute("lang")).toBe("en");
    expect(i18n.language).toBe("tr");
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeTruthy();
  });

  it("offers Turkish, in Turkish, on an English page to a Turkish browser", () => {
    browser("tr-TR", "en");
    go("/en/support");
    render(<LangHint />);
    expect(screen.getByRole("link", { name: TR }).getAttribute("href")).toBe("/support");
    expect(hint()?.getAttribute("lang")).toBe("tr");
    expect(screen.getByRole("button", { name: "Kapat" })).toBeTruthy();
  });

  it.each([
    [["tr-TR", "en"], "/privacy"],
    [["tr"], "/kurumsal"],
    [["en-GB"], "/en/privacy"],
    [["de-DE", "tr"], "/enterprise/care-home"],
  ] as const)("stays away when the browser (%s) already gets its language at %s", (languages, address) => {
    browser(...languages);
    go(address);
    render(<LangHint />);
    expect(hint()).toBeNull();
  });

  it("goes by the first language the browser asks for", () => {
    browser("de-DE", "tr");
    go("/terms");
    render(<LangHint />);
    expect(screen.getByRole("link", { name: EN }).getAttribute("href")).toBe("/en/terms");
  });

  it("stays away where there is no page in the other language", () => {
    go("/no-such-page");
    render(<LangHint />);
    expect(hint()).toBeNull();
  });

  it("keeps the place on the page and leads there without a reload", () => {
    go("/privacy#site-analytics");
    render(<LangHint />);
    const link = screen.getByRole("link", { name: EN });
    expect(link.getAttribute("href")).toBe("/en/privacy#site-analytics");
    fireEvent.click(link);
    expect(`${window.location.pathname}${window.location.hash}`).toBe("/en/privacy#site-analytics");
    expect(i18n.language).toBe("en");
    expect(hint()).toBeNull();
  });

  it("closes for the rest of the visit", () => {
    go("/kvkk");
    const first = render(<LangHint />);
    expect("langhint" in document.documentElement.dataset).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(hint()).toBeNull();
    expect("langhint" in document.documentElement.dataset).toBe(false);
    expect(window.sessionStorage.getItem(HINT_DISMISSED_KEY)).toBe("1");
    first.unmount();
    go("/terms");
    render(<LangHint />);
    expect(hint()).toBeNull();
  });

  it("is never part of the static HTML of a page", () => {
    for (const route of PUBLIC_ROUTES) expect(bodyHtml(route)).not.toMatch(/langhint|also available in English|Türkçesi de var/);
  });
});
