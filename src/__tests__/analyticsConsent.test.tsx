// @vitest-environment-options { "url": "https://premuri.app/" }
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../i18n";
import i18n from "../i18n";
import { CONSENT_KEY, getConsent, readChoice, reopenConsent, resetConsentForTests, saveChoice } from "../analytics/consent";
import { initAnalytics, isAnalyticsAvailable, resetAnalyticsForTests, trackEvent, trackPageView } from "../analytics/gtag";
import ConsentBar from "../components/consent/ConsentBar";
import trCommon from "../i18n/locales/tr/common.json";

const ID = "G-TEST123456";
vi.mock("../config/site", async (original) => ({ ...(await original<typeof import("../config/site")>()), GA_MEASUREMENT_ID: "G-TEST123456" }));

type Entry = unknown[];
const entries = (): Entry[] => (window.dataLayer ?? []).map((args) => Array.from(args as ArrayLike<unknown>));
const events = (name: string): Record<string, unknown>[] => entries().filter(([kind, event]) => kind === "event" && event === name).map((entry) => entry[2] as Record<string, unknown>);
const scripts = (): HTMLScriptElement[] => [...document.querySelectorAll<HTMLScriptElement>('script[src*="googletagmanager"]')];
const go = (address: string): void => window.history.replaceState({}, "", address);
const flags = window as unknown as Record<string, unknown>;

beforeEach(async () => {
  await i18n.changeLanguage("tr");
  window.localStorage.removeItem(CONSENT_KEY);
  resetAnalyticsForTests();
  resetConsentForTests();
  delete window.dataLayer;
  scripts().forEach((script) => script.remove());
  go("/");
});
afterEach(cleanup);

describe("before the visitor answers", () => {
  it("loads nothing, queues nothing and sets no cookie", () => {
    expect(window.location.hostname).toBe("premuri.app");
    expect(isAnalyticsAvailable()).toBe(true);
    initAnalytics();
    trackPageView();
    trackEvent("store_click", { store: "app_store", place: "hub" });
    expect(scripts()).toEqual([]);
    expect(window.dataLayer).toBeUndefined();
    expect(document.cookie).toBe("");
  });

  it("loads nothing after a rejection either, and remembers it", () => {
    initAnalytics();
    saveChoice("denied");
    trackPageView();
    expect(window.localStorage.getItem(CONSENT_KEY)).toBe("denied");
    expect(scripts()).toEqual([]);
    expect(events("page_view")).toEqual([]);
  });

  it("treats anything else in storage as no answer", () => {
    window.localStorage.setItem(CONSENT_KEY, "yes");
    expect(readChoice()).toBeNull();
  });
});

describe("after the visitor accepts", () => {
  it("starts with everything denied, grants analytics only, and loads gtag.js once", () => {
    initAnalytics();
    saveChoice("granted");
    saveChoice("granted");
    expect(scripts().map((script) => script.src)).toEqual([`https://www.googletagmanager.com/gtag/js?id=${ID}`]);
    const [first, second] = entries();
    expect(first).toEqual(["consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied" }]);
    expect(second).toEqual(["consent", "update", { analytics_storage: "granted" }]);
    const config = entries().find(([kind]) => kind === "config");
    expect(config?.[1]).toBe(ID);
    expect(config?.[2]).toMatchObject({ send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  });

  it("reports a page once, with its cleaned address", () => {
    go("/privacy?token=SECRET&utm_source=x#site-analytics");
    initAnalytics();
    saveChoice("granted");
    trackPageView();
    expect(events("page_view")).toHaveLength(1);
    expect(events("page_view")[0]).toMatchObject({ page_location: "https://premuri.app/privacy", page_path: "/privacy" });
    expect(JSON.stringify(entries())).not.toContain("SECRET");
    go("/enterprise#lead");
    trackPageView();
    expect(events("page_view").map((event) => event.page_path)).toEqual(["/privacy", "/enterprise"]);
  });

  it.each(["/card/#TOKEN", "/join/ABC123", "/i/CODE", "/c/CODE", "/ack/x", "/console/patients/7", "/no-such-page?x=1"])("reports nothing at %s", (address) => {
    go(address);
    initAnalytics();
    saveChoice("granted");
    trackPageView();
    trackEvent("language_switch", { language: "en" });
    expect(entries().filter(([kind]) => kind === "event")).toEqual([]);
  });

  it("sends an event with its listed parameters only", () => {
    initAnalytics();
    saveChoice("granted");
    trackEvent("store_click", { store: "app_store", place: "hub", email: "a@b.co", note: "anything else" });
    trackEvent("enterprise_cta", { cta: "a value with spaces <b>", place: "hero" });
    expect(events("store_click")).toEqual([{ store: "app_store", place: "hub", page_location: "https://premuri.app/", page_path: "/", page_referrer: "" }]);
    expect(events("enterprise_cta")[0]).not.toHaveProperty("cta");
  });

  it("reports a click on a marked element", () => {
    initAnalytics();
    saveChoice("granted");
    document.body.insertAdjacentHTML("beforeend", '<a id="probe" href="#" data-track="store_click" data-track-store="google_play" data-track-place="pricing"><span>Google Play</span></a><a id="other" href="#" data-track="made_up">x</a>');
    fireEvent.click(document.querySelector("#probe span")!);
    fireEvent.click(document.querySelector("#other")!);
    expect(events("store_click")).toHaveLength(1);
    expect(events("store_click")[0]).toMatchObject({ store: "google_play", place: "pricing" });
    expect(events("made_up")).toEqual([]);
    document.querySelectorAll("#probe, #other").forEach((element) => element.remove());
  });

  it("stops and deletes the cookies when the consent is withdrawn", () => {
    initAnalytics();
    saveChoice("granted");
    document.cookie = "_ga=GA1.1.1.1; path=/";
    document.cookie = "_ga_TEST123456=GS1.1; path=/";
    document.cookie = "other=stays; path=/";
    saveChoice("denied");
    expect(flags[`ga-disable-${ID}`]).toBe(true);
    expect(entries().at(-1)).toEqual(["consent", "update", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied" }]);
    expect(document.cookie).toBe("other=stays");
    const before = entries().length;
    trackPageView();
    trackEvent("language_switch", { language: "en" });
    expect(entries()).toHaveLength(before);
    document.cookie = "other=; Max-Age=0; path=/";
  });
});

describe("the consent bar", () => {
  it("asks with two equal buttons and a link to the policy, and goes away with the answer", () => {
    render(<ConsentBar />);
    const bar = screen.getByRole("region", { name: trCommon.consent.label });
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((button) => button.textContent)).toEqual([trCommon.consent.reject, trCommon.consent.accept]);
    expect(new Set(buttons.map((button) => button.className)).size).toBe(1);
    expect(bar.querySelector("a")?.getAttribute("href")).toBe("/privacy#site-analytics");
    fireEvent.click(buttons[0]!);
    expect(screen.queryByRole("region", { name: trCommon.consent.label })).toBeNull();
    expect(getConsent().choice).toBe("denied");
  });

  it("stays away once answered and comes back, focused, when asked for from the footer", () => {
    saveChoice("granted");
    render(<ConsentBar />);
    expect(screen.queryByRole("region")).toBeNull();
    act(() => reopenConsent());
    expect(document.activeElement).toBe(screen.getByRole("region", { name: trCommon.consent.label }));
    fireEvent.click(screen.getByRole("button", { name: trCommon.consent.reject }));
    expect(window.localStorage.getItem(CONSENT_KEY)).toBe("denied");
    expect(screen.queryByRole("region")).toBeNull();
  });
});
