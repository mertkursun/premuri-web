import { SITE_URL } from "../config/site";
import { getConsent, subscribeConsent } from "./consent";
import { analyticsPath, isAnalyticsHost, readMeasurementId } from "./gate";
import { deleteVisitCookies, touchVisit } from "./session";

/**
 * Google Analytics 4 without Google's script: the site itself posts each hit to GA's collection address, so only the fields
 * written here ever leave the page. Nothing is sent, and no cookie is written, before the visitor accepts. Page views carry
 * a cleaned address (public pages only, no query string, no hash); advertising signals stay off. No personal data is sent.
 * Google still sees what every web request carries: the IP address and the browser's User-Agent header.
 */
export const COLLECT_URL = "https://www.google-analytics.com/g/collect";
/** Consent state of every hit: analytics granted, advertising denied; `npa` switches ad personalisation off. */
const CONSENT_FIELDS = { gcs: "G101", npa: "1" } as const;
/** Time on the page after which Google counts the session as engaged. */
const ENGAGED_AFTER_MS = 10_000;

/** Events the site may send, with the only parameters each may carry. */
export const EVENTS = {
  store_click: ["store", "place"],
  language_switch: ["language"],
  enterprise_cta: ["cta", "place"],
  generate_lead: [],
} as const satisfies Record<string, readonly string[]>;
export type EventName = keyof typeof EVENTS;
type HitName = EventName | "page_view" | "user_engagement";

/** What one page load remembers between hits. */
interface PageState {
  /** Random number of this page load (`_p`). */
  pageId: number;
  /** Hits sent so far (`_s`). */
  hits: number;
  lastPath: string | null;
  /** Visible time not yet reported (`_et`), and the moment the page last became visible. */
  pendingMs: number;
  visibleSince: number | null;
  /** Visible time since the visitor accepted. */
  totalMs: number;
}

const newState = (): PageState => ({
  pageId: Math.floor(Math.random() * 2 ** 31),
  hits: 0,
  lastPath: null,
  pendingMs: 0,
  visibleSince: typeof document !== "undefined" && document.visibilityState === "visible" ? Date.now() : null,
  totalMs: 0,
});

let state: PageState = newState();

const currentId = (): string | null => (isAnalyticsHost(window.location.hostname) ? readMeasurementId() : null);

/** Analytics is configured for this host at all (whatever the visitor answered). Decides whether the consent bar exists. */
export const isAnalyticsAvailable = (): boolean => typeof window !== "undefined" && currentId() !== null;

const isActive = (): boolean => isAnalyticsAvailable() && getConsent().choice === "granted";

const referrerOrigin = (): string => {
  try {
    return document.referrer ? new URL(document.referrer).origin : "";
  } catch {
    return "";
  }
};

/** Moves the visible time up to now into the counters. */
function settleVisibleTime(now: number): void {
  if (state.visibleSince === null) return;
  const elapsed = Math.max(0, now - state.visibleSince);
  state = { ...state, pendingMs: state.pendingMs + elapsed, totalMs: state.totalMs + elapsed, visibleSince: now };
}

/**
 * An empty POST; the hit is the query string. `fetch` goes first because it can leave cookies out (a beacon always
 * sends any google-analytics.com cookie the browser holds) and `keepalive` lets it outlive the page; the beacon is the fallback.
 */
function post(url: string): void {
  try {
    if (typeof fetch === "function") return void fetch(url, { method: "POST", keepalive: true, mode: "no-cors", credentials: "omit" }).catch(() => undefined);
    if (typeof navigator.sendBeacon === "function") navigator.sendBeacon(url);
  } catch {
    /* A blocked request must never break the page; the hit is simply lost. */
  }
}

/** Builds and sends one hit. Every field that leaves the page is listed here. */
function send(id: string, name: HitName, path: string, params: Readonly<Record<string, string>> = {}): void {
  const now = Date.now();
  settleVisibleTime(now);
  const visit = touchVisit(now, name === "page_view", state.totalMs >= ENGAGED_AFTER_MS);
  const engagedMs = state.pendingMs;
  state = { ...state, hits: state.hits + 1, pendingMs: 0 };
  const referrer = referrerOrigin();
  const fields: [string, string][] = [
    ["v", "2"],
    ["tid", id],
    ["cid", visit.clientId],
    ["sid", String(visit.sessionId)],
    ["sct", String(visit.sessionCount)],
    ["seg", visit.isEngaged ? "1" : "0"],
    ["_p", String(state.pageId)],
    ["_s", String(state.hits)],
    ...Object.entries(CONSENT_FIELDS),
    ["dl", `${SITE_URL}${path}`],
    ...(referrer ? [["dr", referrer] as [string, string]] : []),
    ["dt", document.title],
    ["ul", document.documentElement.lang.toLowerCase()],
    ["en", name],
    ...(visit.isFirstVisit ? [["_fv", "1"] as [string, string]] : []),
    ...(visit.isSessionStart ? [["_ss", "1"] as [string, string]] : []),
    ...(engagedMs > 0 ? [["_et", String(engagedMs)] as [string, string]] : []),
    ...Object.entries(params).map(([key, value]): [string, string] => [`ep.${key}`, value]),
  ];
  post(`${COLLECT_URL}?${new URLSearchParams(fields).toString()}`);
}

/** Reports the current page once per address, when it is a public page and the visitor has accepted. */
export function trackPageView(): void {
  const id = isActive() ? currentId() : null;
  const path = analyticsPath(window.location.pathname);
  if (!id || path === null || path === state.lastPath) return;
  state = { ...state, lastPath: path };
  send(id, "page_view", path);
}

/** Sends one of the site's events. Only the listed parameters pass, and only short plain words. */
export function trackEvent(name: EventName, params: Readonly<Record<string, string>> = {}): void {
  const id = isActive() ? currentId() : null;
  const path = analyticsPath(window.location.pathname);
  if (!id || path === null) return;
  const allowed: readonly string[] = EVENTS[name];
  const safe = Object.fromEntries(Object.entries(params).filter(([key, value]) => allowed.includes(key) && /^[\w-]{1,40}$/.test(value)));
  send(id, name, path, safe);
}

/** Clicks on elements marked `data-track="<event>"` (parameters in `data-track-<name>`), so components need no handler. */
function onClick(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-track]") : null;
  const name = target?.dataset.track;
  if (!target || !name || !(name in EVENTS)) return;
  const params = Object.fromEntries(
    Object.entries(target.dataset).flatMap(([key, value]) => (key.startsWith("track") && key !== "track" && value ? [[key.slice("track".length).toLowerCase(), value]] : [])),
  );
  trackEvent(name as EventName, params);
}

/** The page is hidden or left: tells GA how long it was looked at since the last hit, when that is more than nothing. */
function reportEngagement(): void {
  const now = Date.now();
  settleVisibleTime(now);
  state = { ...state, visibleSince: null };
  const id = isActive() ? currentId() : null;
  const path = analyticsPath(window.location.pathname);
  if (!id || path === null || state.pendingMs <= 0) return;
  send(id, "user_engagement", path);
}

function onVisibilityChange(): void {
  if (document.visibilityState === "hidden") reportEngagement();
  else state = { ...state, visibleSince: Date.now() };
}

function applyConsent(): void {
  if (!currentId()) return;
  const { choice } = getConsent();
  if (choice === "granted") {
    /* The clock starts with the consent: time on the page before it is never reported. */
    if (state.lastPath === null) state = { ...state, pendingMs: 0, totalMs: 0, visibleSince: document.visibilityState === "visible" ? Date.now() : null };
    return trackPageView();
  }
  if (choice !== "denied") return;
  /* Withdrawal: nothing more is sent, the cookies go, and a later acceptance starts as a new visitor. */
  state = { ...state, lastPath: null, pendingMs: 0 };
  deleteVisitCookies();
}

let uninstall: (() => void) | null = null;

/** Called once when the site starts. Does nothing without a measurement ID or off the marketing host. */
export function initAnalytics(): void {
  if (uninstall || !isAnalyticsAvailable()) return;
  const unsubscribe = subscribeConsent(applyConsent);
  document.addEventListener("click", onClick);
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("pagehide", reportEngagement);
  uninstall = () => {
    unsubscribe();
    document.removeEventListener("click", onClick);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("pagehide", reportEngagement);
  };
  applyConsent();
}

/** For tests: forget everything held in memory. */
export function resetAnalyticsForTests(): void {
  uninstall?.();
  uninstall = null;
  state = newState();
}
