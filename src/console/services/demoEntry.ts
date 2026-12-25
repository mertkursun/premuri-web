import { edgeFunctionUrl } from "../../config/publicEnv";
import { getSupabase } from "./supabase";

/**
 * The demo door of the console (DESIGN-DEMO-ENTRY §2, §6): asks the public `org-demo-enter` function for an access token
 * of the demo visitor account and installs it in this tab. The server opens the session (second step included); no
 * password, secret or refresh token ever reaches the browser.
 */
export const ORG_DEMO_ENTER_FUNCTION = "org-demo-enter";
/** Supabase refuses an empty refresh token; this one can never be exchanged, so the session ends with its access token. */
export const DEMO_NO_REFRESH = "demo-no-refresh";
/** How long one request may take, like the request form of the site. */
export const DEMO_TIMEOUT_MS = 15_000;
/** The wait before the one automatic retry when the server names none. */
export const DEMO_BUSY_RETRY_MS = 5_000;
const MAX_BUSY_RETRY_MS = 30_000;
const DEMO_FLAG_KEY = "pc.demo";

export type DemoEntryFailure = "disabled" | "tooMany" | "busy" | "unavailable";
export type DemoTokenResult = { ok: true; accessToken: string } | { ok: false; failure: DemoEntryFailure; retryAfterMs: number };
export type DemoInstallResult = "installed" | "occupied" | "failed";

const refused = (failure: DemoEntryFailure, retryAfterMs = DEMO_BUSY_RETRY_MS): DemoTokenResult => ({ ok: false, failure, retryAfterMs });

async function readBody(response: Response): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await response.json();
    return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function retryAfterMs(response: Response): number {
  const seconds = Number(response.headers.get("Retry-After"));
  if (!Number.isFinite(seconds) || seconds <= 0) return DEMO_BUSY_RETRY_MS;
  return Math.min(seconds * 1000, MAX_BUSY_RETRY_MS);
}

/**
 * One request. Every answer the function does not define, a body without a token, a network failure and a request past
 * `DEMO_TIMEOUT_MS` read as "unavailable".
 */
export async function requestDemoToken(send: typeof fetch = fetch): Promise<DemoTokenResult> {
  const url = edgeFunctionUrl(ORG_DEMO_ENTER_FUNCTION);
  if (!url) return refused("unavailable");
  try {
    const response = await send(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      signal: AbortSignal.timeout(DEMO_TIMEOUT_MS),
    });
    if (response.status === 429) return refused("tooMany");
    const body = await readBody(response);
    if (response.status === 503 && body.error === "DISABLED") return refused("disabled");
    if (response.status === 503 && body.error === "BUSY") return refused("busy", retryAfterMs(response));
    const token = body.access_token;
    const isToken = response.status === 200 && typeof token === "string" && token !== "" && typeof body.expires_at === "number";
    return isToken ? { ok: true, accessToken: token } : refused("unavailable");
  } catch {
    return refused("unavailable");
  }
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, ms));

/**
 * The request, repeated once by itself when the server is busy, after the wait the server names. A second "busy" is
 * returned as it is; `isWanted` (the page is still open) is asked before the second request.
 */
export async function requestDemoTokenPatiently(isWanted: () => boolean = () => true, send: typeof fetch = fetch): Promise<DemoTokenResult> {
  const first = await requestDemoToken(send);
  if (first.ok || first.failure !== "busy") return first;
  await wait(first.retryAfterMs);
  return isWanted() ? requestDemoToken(send) : first;
}

/** The server's own mark on the demo visitor account; `user_metadata` (which a user can write) does not count. */
const isDemoUser = (user: { app_metadata?: Record<string, unknown> } | null | undefined): boolean => user?.app_metadata?.premuri_demo === true;

/**
 * Puts the token in this tab's client. A session that is already there is never replaced ("occupied"), and a token whose
 * account does not carry the server's demo mark is dropped again: only a demo session can come in through this door.
 */
export async function installDemoSession(accessToken: string): Promise<DemoInstallResult> {
  try {
    const auth = getSupabase().auth;
    const current = await auth.getSession();
    if (current.data.session) return "occupied";
    const { data, error } = await auth.setSession({ access_token: accessToken, refresh_token: DEMO_NO_REFRESH });
    if (error || !data.session) return "failed";
    if (isDemoUser(data.user)) return "installed";
    await auth.signOut({ scope: "local" });
    return "failed";
  } catch {
    return "failed";
  }
}

/**
 * A note for the login page, kept for this tab only: a demo was opened here. It decides nothing but which words the
 * signed-out login page shows; what a session may see or do never depends on it.
 */
export function noteDemoOpened(): void {
  try {
    window.sessionStorage.setItem(DEMO_FLAG_KEY, "1");
  } catch {
    /* Private mode: the login page simply shows its usual form later. */
  }
}

export function wasDemoOpened(): boolean {
  try {
    return window.sessionStorage.getItem(DEMO_FLAG_KEY) === "1";
  } catch {
    return false;
  }
}

export function forgetDemoOpened(): void {
  try {
    window.sessionStorage.removeItem(DEMO_FLAG_KEY);
  } catch {
    /* Nothing was kept. */
  }
}
