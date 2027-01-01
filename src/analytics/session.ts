/**
 * The two first-party cookies of the site's own Google Analytics sender: who (a random client ID) and which visit (session).
 * Both names start with `_ga`, both are written only after the visitor accepts and both are deleted on withdrawal.
 */
export const CLIENT_COOKIE = "_ga_pm";
export const SESSION_COOKIE = "_ga_pm_s";
/** Thirteen months. */
const COOKIE_SECONDS = 60 * 60 * 24 * 395;
/** A visit ends after half an hour without a hit. */
const SESSION_TIMEOUT_SECONDS = 30 * 60;
/** Google counts a session as engaged from its second page view (or after ten seconds, see ga4.ts). */
const ENGAGED_PAGE_VIEWS = 2;

export interface Visit {
  clientId: string;
  sessionId: number;
  sessionCount: number;
  isEngaged: boolean;
  isFirstVisit: boolean;
  isSessionStart: boolean;
}

interface Session {
  id: number;
  count: number;
  lastSeen: number;
  isEngaged: boolean;
  pageViews: number;
}

function readCookie(name: string): string | null {
  const found = document.cookie.split(";").map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(`${name}=`));
  return found ? found.slice(name.length + 1) : null;
}

/** Host-only on purpose: the cookie never travels to the console or admin hosts. */
function writeCookie(name: string, value: string): void {
  document.cookie = `${name}=${value}; Max-Age=${COOKIE_SECONDS}; path=/; SameSite=Lax; Secure`;
}

function readSession(): Session | null {
  const parts = (readCookie(SESSION_COOKIE) ?? "").split(".").map(Number);
  const [id, count, lastSeen, engaged, pageViews] = parts;
  if (parts.length !== 5 || parts.some((part) => !Number.isInteger(part) || part < 0) || id === undefined || count === undefined || lastSeen === undefined) return null;
  return { id, count, lastSeen, isEngaged: engaged === 1, pageViews: pageViews ?? 0 };
}

const randomUint32 = (): number => window.crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

/**
 * The visitor and the visit a hit belongs to, creating or renewing the cookies. Call only with consent.
 * `hasEngagedNow` marks the session engaged (ten seconds on the page); a second page view does the same.
 */
export function touchVisit(nowMs: number, isPageView: boolean, hasEngagedNow: boolean): Visit {
  const now = Math.floor(nowMs / 1000);
  const storedClient = readCookie(CLIENT_COOKIE);
  const isFirstVisit = storedClient === null || !/^\d{1,10}\.\d{1,10}$/.test(storedClient);
  const clientId = isFirstVisit ? `${randomUint32()}.${now}` : storedClient;
  const stored = readSession();
  const isSessionStart = stored === null || now - stored.lastSeen > SESSION_TIMEOUT_SECONDS;
  const base: Session = isSessionStart ? { id: now, count: (stored?.count ?? 0) + 1, lastSeen: now, isEngaged: false, pageViews: 0 } : stored;
  const pageViews = base.pageViews + (isPageView ? 1 : 0);
  const session: Session = { ...base, lastSeen: now, pageViews, isEngaged: base.isEngaged || hasEngagedNow || pageViews >= ENGAGED_PAGE_VIEWS };
  writeCookie(CLIENT_COOKIE, clientId);
  writeCookie(SESSION_COOKIE, [session.id, session.count, session.lastSeen, session.isEngaged ? 1 : 0, session.pageViews].join("."));
  return { clientId, sessionId: session.id, sessionCount: session.count, isEngaged: session.isEngaged, isFirstVisit, isSessionStart };
}

/** Withdrawal: every cookie whose name is `_ga` or starts with `_ga_` goes, on every domain it may have been set for. */
export function deleteVisitCookies(): void {
  const names = document.cookie.split(";").map((cookie) => cookie.split("=")[0]?.trim() ?? "").filter((name) => name === "_ga" || name.startsWith("_ga_"));
  const domains = ["", `; domain=${window.location.hostname}`, "; domain=.premuri.app"];
  for (const name of names) for (const domain of domains) document.cookie = `${name}=; Max-Age=0; path=/${domain}`;
}
