// @vitest-environment-options { "url": "https://premuri.app/" }
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../i18n";
import i18n from "../i18n";
import { CONSENT_KEY, getConsent, readChoice, reopenConsent, resetConsentForTests, saveChoice } from "../analytics/consent";
import { COLLECT_URL, initAnalytics, isAnalyticsAvailable, resetAnalyticsForTests, trackEvent, trackPageView } from "../analytics/ga4";
import { CLIENT_COOKIE, SESSION_COOKIE } from "../analytics/session";
import ConsentBar from "../components/consent/ConsentBar";
import trCommon from "../i18n/locales/tr/common.json";

const ID = "G-TEST123456";
vi.mock("../config/site", async (original) => ({ ...(await original<typeof import("../config/site")>()), GA_MEASUREMENT_ID: "G-TEST123456" }));

/** Every field a hit may carry; anything else in a request fails the tests. */
const FIELDS = ["v", "tid", "cid", "sid", "sct", "seg", "_p", "_s", "gcs", "npa", "dl", "dr", "dt", "ul", "en", "_fv", "_ss", "_et"];
const START = new Date("2027-01-02T10:00:00Z");

const beacon = vi.fn<(url: string, body?: unknown) => boolean>(() => true);
const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(() => Promise.resolve(new Response(null)));
const sent = (): string[] => [...beacon.mock.calls.map(([url]) => url), ...fetchMock.mock.calls.map(([url]) => url)];
const hits = (): Record<string, string>[] => sent().map((url) => Object.fromEntries(new URL(url).searchParams));
const hitsOf = (name: string): Record<string, string>[] => hits().filter((hit) => hit.en === name);
const cookieNames = (): string[] => document.cookie.split(";").map((cookie) => cookie.split("=")[0]?.trim() ?? "").filter(Boolean);
const go = (address: string): void => window.history.replaceState({}, "", address);
const setVisibility = (value: "visible" | "hidden"): void => {
  Object.defineProperty(document, "visibilityState", { value, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
};

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(START);
  await i18n.changeLanguage("tr");
  window.localStorage.removeItem(CONSENT_KEY);
  for (const name of cookieNames()) document.cookie = `${name}=; Max-Age=0; path=/`;
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  beacon.mockClear().mockReturnValue(true);
  fetchMock.mockClear();
  Object.defineProperty(navigator, "sendBeacon", { value: beacon, configurable: true });
  vi.stubGlobal("fetch", fetchMock);
  resetAnalyticsForTests();
  resetConsentForTests();
  document.title = "Premuri";
  go("/");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("before the visitor answers", () => {
  it("sends nothing, loads no script and sets no cookie", () => {
    expect(window.location.hostname).toBe("premuri.app");
    expect(isAnalyticsAvailable()).toBe(true);
    initAnalytics();
    trackPageView();
    trackEvent("store_click", { store: "app_store", place: "hub" });
    setVisibility("hidden");
    window.dispatchEvent(new Event("pagehide"));
    expect(sent()).toEqual([]);
    expect(document.querySelectorAll("script[src]")).toHaveLength(0);
    expect("dataLayer" in window).toBe(false);
    expect(document.cookie).toBe("");
  });

  it("sends nothing after a rejection either, and remembers it", () => {
    initAnalytics();
    saveChoice("denied");
    trackPageView();
    vi.advanceTimersByTime(5000);
    setVisibility("hidden");
    expect(window.localStorage.getItem(CONSENT_KEY)).toBe("denied");
    expect(sent()).toEqual([]);
    expect(document.cookie).toBe("");
  });

  it("treats anything else in storage as no answer", () => {
    window.localStorage.setItem(CONSENT_KEY, "yes");
    expect(readChoice()).toBeNull();
  });
});

describe("after the visitor accepts", () => {
  it("posts the page view straight to Google, with the chosen fields and nothing else", () => {
    initAnalytics();
    saveChoice("granted");
    saveChoice("granted");
    expect(beacon).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "POST", credentials: "omit", keepalive: true });
    expect(sent()[0]?.startsWith(`${COLLECT_URL}?v=2&tid=${ID}&`)).toBe(true);
    const [hit] = hits();
    expect(hit).toMatchObject({ v: "2", tid: ID, sct: "1", seg: "0", _s: "1", gcs: "G101", npa: "1", dl: "https://premuri.app/", dt: "Premuri", ul: "tr", en: "page_view", _fv: "1", _ss: "1" });
    expect(hit?.cid).toMatch(new RegExp(`^\\d+\\.${Math.floor(START.getTime() / 1000)}$`));
    expect(hit?.sid).toBe(String(Math.floor(START.getTime() / 1000)));
    expect(hit).not.toHaveProperty("dr");
    expect(hit).not.toHaveProperty("_et");
    expect(document.querySelectorAll("script[src]")).toHaveLength(0);
    expect("dataLayer" in window).toBe(false);
  });

  it("falls back to a cookieless fetch when the beacon is refused", () => {
    beacon.mockReturnValue(false);
    initAnalytics();
    saveChoice("granted");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[1]).toEqual({ method: "POST", keepalive: true, mode: "no-cors", credentials: "omit" });
  });

  it("keeps the visitor and the visit in two first-party _ga cookies", () => {
    initAnalytics();
    saveChoice("granted");
    expect(cookieNames().sort()).toEqual([CLIENT_COOKIE, SESSION_COOKIE]);
    expect(cookieNames().every((name) => name.startsWith("_ga"))).toBe(true);
    vi.advanceTimersByTime(60_000);
    trackEvent("language_switch", { language: "en" });
    const [first, second] = hits();
    expect(second).toMatchObject({ cid: first?.cid, sid: first?.sid, sct: "1", _p: first?._p, _s: "2", _et: "60000", seg: "1", "ep.language": "en" });
    expect(second).not.toHaveProperty("_fv");
    expect(second).not.toHaveProperty("_ss");
  });

  it("starts a new session after half an hour without a hit, for the same visitor", () => {
    initAnalytics();
    saveChoice("granted");
    setVisibility("hidden");
    vi.advanceTimersByTime(31 * 60_000);
    setVisibility("visible");
    trackEvent("generate_lead");
    const [first, later] = hits();
    expect(hits().map((hit) => hit.en)).toEqual(["page_view", "generate_lead"]);
    expect(later).toMatchObject({ cid: first?.cid, sct: "2", _ss: "1", seg: "0" });
    expect(later?.sid).not.toBe(first?.sid);
    expect(later).not.toHaveProperty("_fv");
  });

  it("never reports the time spent on the page before the consent", () => {
    initAnalytics();
    vi.advanceTimersByTime(45_000);
    saveChoice("granted");
    expect(hits()[0]).not.toHaveProperty("_et");
    expect(hits()[0]?.seg).toBe("0");
  });

  it("reports a page once, with its cleaned address", () => {
    go("/privacy?token=SECRET&utm_source=x#site-analytics");
    initAnalytics();
    saveChoice("granted");
    trackPageView();
    expect(hitsOf("page_view")).toHaveLength(1);
    expect(hitsOf("page_view")[0]?.dl).toBe("https://premuri.app/privacy");
    go("/enterprise?code=SECRET#lead");
    trackPageView();
    expect(hitsOf("page_view").map((hit) => hit.dl)).toEqual(["https://premuri.app/privacy", "https://premuri.app/enterprise"]);
    expect(hitsOf("page_view")[1]?.seg).toBe("1");
    expect(sent().join(" ")).not.toContain("SECRET");
    for (const hit of hits()) expect(hit.dl).not.toMatch(/[?#]/);
  });

  it.each(["/card/#TOKEN", "/join/ABC123", "/i/CODE", "/c/CODE", "/ack/x", "/console/patients/7", "/no-such-page?x=1"])("sends nothing at %s", (address) => {
    go(address);
    initAnalytics();
    saveChoice("granted");
    trackPageView();
    trackEvent("language_switch", { language: "en" });
    vi.advanceTimersByTime(5000);
    setVisibility("hidden");
    window.dispatchEvent(new Event("pagehide"));
    expect(sent()).toEqual([]);
  });

  it("sends an event with its listed parameters only", () => {
    initAnalytics();
    saveChoice("granted");
    trackEvent("store_click", { store: "app_store", place: "hub", email: "a@b.co", note: "anything else" });
    trackEvent("enterprise_cta", { cta: "a value with spaces <b>", place: "hero" });
    const [click] = hitsOf("store_click");
    expect(click).toMatchObject({ "ep.store": "app_store", "ep.place": "hub", dl: "https://premuri.app/" });
    expect(Object.keys(click ?? {}).filter((key) => key.startsWith("ep."))).toEqual(["ep.store", "ep.place"]);
    expect(Object.keys(hitsOf("enterprise_cta")[0] ?? {}).filter((key) => key.startsWith("ep."))).toEqual(["ep.place"]);
    for (const hit of hits()) expect(Object.keys(hit).filter((key) => !key.startsWith("ep.") && !FIELDS.includes(key))).toEqual([]);
    expect(sent().join(" ")).not.toMatch(/a%40b|anything|spaces/);
  });

  it("sends only the origin of the page the visitor came from", () => {
    Object.defineProperty(document, "referrer", { value: "https://www.example.com/search?q=private+words", configurable: true });
    initAnalytics();
    saveChoice("granted");
    expect(hits()[0]?.dr).toBe("https://www.example.com");
    Object.defineProperty(document, "referrer", { value: "", configurable: true });
  });

  it("reports a click on a marked element", () => {
    initAnalytics();
    saveChoice("granted");
    document.body.insertAdjacentHTML("beforeend", '<a id="probe" href="#" data-track="store_click" data-track-store="google_play" data-track-place="pricing"><span>Google Play</span></a><a id="other" href="#" data-track="made_up">x</a>');
    fireEvent.click(document.querySelector("#probe span")!);
    fireEvent.click(document.querySelector("#other")!);
    expect(hitsOf("store_click")).toHaveLength(1);
    expect(hitsOf("store_click")[0]).toMatchObject({ "ep.store": "google_play", "ep.place": "pricing" });
    expect(hitsOf("made_up")).toEqual([]);
    document.querySelectorAll("#probe, #other").forEach((element) => element.remove());
  });

  it("tells how long the page was looked at when it is hidden or left, once", () => {
    initAnalytics();
    saveChoice("granted");
    vi.advanceTimersByTime(12_000);
    setVisibility("hidden");
    window.dispatchEvent(new Event("pagehide"));
    expect(hitsOf("user_engagement")).toHaveLength(1);
    expect(hitsOf("user_engagement")[0]).toMatchObject({ _et: "12000", seg: "1", dl: "https://premuri.app/" });
    vi.advanceTimersByTime(60_000);
    setVisibility("visible");
    vi.advanceTimersByTime(3000);
    window.dispatchEvent(new Event("pagehide"));
    expect(hitsOf("user_engagement").map((hit) => hit._et)).toEqual(["12000", "3000"]);
  });

  it("stops and deletes the cookies when the consent is withdrawn", () => {
    initAnalytics();
    saveChoice("granted");
    document.cookie = "_ga=GA1.1.1.1; path=/";
    document.cookie = "_ga_TEST123456=GS1.1; path=/";
    document.cookie = "other=stays; path=/";
    saveChoice("denied");
    expect(document.cookie).toBe("other=stays");
    const before = sent().length;
    trackPageView();
    trackEvent("language_switch", { language: "en" });
    vi.advanceTimersByTime(5000);
    setVisibility("hidden");
    window.dispatchEvent(new Event("pagehide"));
    expect(sent()).toHaveLength(before);
    expect(document.cookie).toBe("other=stays");
    document.cookie = "other=; Max-Age=0; path=/";
  });

  it("counts a visitor who accepts again as a new one", () => {
    initAnalytics();
    saveChoice("granted");
    saveChoice("denied");
    vi.advanceTimersByTime(2000);
    saveChoice("granted");
    const [first, again] = hitsOf("page_view");
    expect(again).toMatchObject({ _fv: "1", _ss: "1", sct: "1" });
    expect(again?.cid).not.toBe(first?.cid);
    expect(again).not.toHaveProperty("_et");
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
