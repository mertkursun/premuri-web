import { SITE_URL } from "../config/site";
import { getConsent, subscribeConsent } from "./consent";
import { analyticsPath, isAnalyticsHost, readMeasurementId } from "./gate";

/**
 * Google Analytics 4 through gtag.js, loaded only after the visitor accepts (Consent Mode v2, everything denied by default).
 * Page views are sent by hand with a cleaned address; advertising signals stay off. No personal data is ever sent.
 */
declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

/**
 * Google's own gtag.js for this measurement ID, served from this site (public/ga/gtag.js) so the page's
 * `script-src 'self'` stays as strict as the console needs. Refresh the copy when the ID or Google's tag changes:
 * `curl -o public/ga/gtag.js "https://www.googletagmanager.com/gtag/js?id=<ID>"`.
 */
const SCRIPT_URL = "/ga/gtag.js";
/** Thirteen months, instead of Google's two years. */
const COOKIE_SECONDS = 60 * 60 * 24 * 395;
const DENIED = { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied" } as const;

/** Events the site may send, with the only parameters each may carry. */
export const EVENTS = {
  store_click: ["store", "place"],
  language_switch: ["language"],
  enterprise_cta: ["cta", "place"],
  generate_lead: [],
} as const satisfies Record<string, readonly string[]>;
export type EventName = keyof typeof EVENTS;

let isStarted = false;
let lastPath: string | null = null;

const currentId = (): string | null => (isAnalyticsHost(window.location.hostname) ? readMeasurementId() : null);

/** Analytics is configured for this host at all (whatever the visitor answered). Decides whether the consent bar exists. */
export const isAnalyticsAvailable = (): boolean => typeof window !== "undefined" && currentId() !== null;

const isActive = (): boolean => isAnalyticsAvailable() && getConsent().choice === "granted";

/* gtag.js reads the `arguments` objects pushed here; an array would be ignored. */
function gtag(..._args: unknown[]): void {
  // eslint-disable-next-line prefer-rest-params
  (window.dataLayer ??= []).push(arguments);
}

const referrerOrigin = (): string => {
  try {
    return document.referrer ? new URL(document.referrer).origin : "";
  } catch {
    return "";
  }
};

/** The address GA is told: the public page's path only, never the query string or the hash. */
const pageFields = (path: string) => ({ page_location: `${SITE_URL}${path}`, page_path: path, page_referrer: referrerOrigin() });

function start(id: string): void {
  (window as unknown as Record<string, unknown>)[`ga-disable-${id}`] = false;
  if (isStarted) return void gtag("consent", "update", { analytics_storage: "granted" });
  isStarted = true;
  gtag("consent", "default", DENIED);
  gtag("consent", "update", { analytics_storage: "granted" });
  gtag("js", new Date());
  /* Set globally too: a self-hosted tag configures its own ID on load, and that first pass must not send a page view or the real address. */
  gtag("set", { send_page_view: false, ...pageFields(analyticsPath(window.location.pathname) ?? "/") });
  gtag("config", id, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_expires: COOKIE_SECONDS,
    cookie_flags: "SameSite=Lax;Secure",
    ...pageFields(analyticsPath(window.location.pathname) ?? "/"),
  });
  const script = document.createElement("script");
  script.async = true;
  script.src = `${SCRIPT_URL}?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
}

/** Withdrawal: GA stops sending and its cookies are deleted. */
function stop(id: string): void {
  (window as unknown as Record<string, unknown>)[`ga-disable-${id}`] = true;
  if (isStarted) gtag("consent", "update", DENIED);
  const names = document.cookie.split(";").map((cookie) => cookie.split("=")[0]?.trim() ?? "").filter((name) => name === "_ga" || name.startsWith("_ga_"));
  const domains = ["", `; domain=${window.location.hostname}`, "; domain=.premuri.app"];
  for (const name of names) for (const domain of domains) document.cookie = `${name}=; Max-Age=0; path=/${domain}`;
}

/** Reports the current page once per address, when it is a public page and the visitor has accepted. */
export function trackPageView(): void {
  if (!isActive()) return;
  const path = analyticsPath(window.location.pathname);
  if (path === null || path === lastPath) return;
  lastPath = path;
  gtag("event", "page_view", { ...pageFields(path), page_title: document.title, language: document.documentElement.lang });
}

/** Sends one of the site's events. Only the listed parameters pass, and only short plain words. */
export function trackEvent(name: EventName, params: Readonly<Record<string, string>> = {}): void {
  if (!isActive()) return;
  const path = analyticsPath(window.location.pathname);
  if (path === null) return;
  const allowed: readonly string[] = EVENTS[name];
  const safe = Object.fromEntries(Object.entries(params).filter(([key, value]) => allowed.includes(key) && /^[\w-]{1,40}$/.test(value)));
  gtag("event", name, { ...safe, ...pageFields(path) });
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

function applyConsent(): void {
  const id = currentId();
  if (!id) return;
  const { choice } = getConsent();
  if (choice === "granted") {
    start(id);
    trackPageView();
  } else if (choice === "denied") {
    lastPath = null;
    stop(id);
  }
}

let uninstall: (() => void) | null = null;

/** Called once when the site starts. Does nothing without a measurement ID or off the marketing host. */
export function initAnalytics(): void {
  if (uninstall || !isAnalyticsAvailable()) return;
  const unsubscribe = subscribeConsent(applyConsent);
  document.addEventListener("click", onClick);
  uninstall = () => {
    unsubscribe();
    document.removeEventListener("click", onClick);
  };
  applyConsent();
}

/** For tests: forget everything held in memory. */
export function resetAnalyticsForTests(): void {
  uninstall?.();
  uninstall = null;
  isStarted = false;
  lastPath = null;
}
