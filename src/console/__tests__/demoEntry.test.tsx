import { createClient } from "@supabase/supabase-js";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, SIGNED_OUT, type AuthStatus } from "../auth/authContext";
import { registerConsoleNs } from "../i18n/ns";
import i18n from "../../i18n";

type Reply = { data: Record<string, unknown>; error: unknown };
const calls: { name: string; args: unknown }[] = [];
let current: Reply = { data: { session: null }, error: null };
let installed: Reply = { data: { session: { access_token: "t" }, user: { app_metadata: { premuri_demo: true } } }, error: null };
const auth = {
  getSession: async () => current,
  setSession: async (args: unknown) => {
    calls.push({ name: "setSession", args });
    return installed;
  },
  signOut: async (args: unknown) => {
    calls.push({ name: "signOut", args });
    return { error: null };
  },
};
vi.mock("../services/supabase", () => ({ getSupabase: () => ({ auth }), ConsoleConfigError: class ConsoleConfigError extends Error {} }));
const { DemoEntryPage } = await import("../routes/DemoEntryPage");
const { DEMO_BUSY_RETRY_MS, DEMO_NO_REFRESH, installDemoSession, requestDemoToken, requestDemoTokenPatiently, wasDemoOpened } = await import("../services/demoEntry");

registerConsoleNs();

const URL = "https://project.example/functions/v1/org-demo-enter";
const answer = (status: number, body: unknown = {}, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
const TOKEN = { access_token: "demo-token", expires_at: 1_900_000_000 };
/** Answers the requests in order; the last answer repeats. */
function serve(...answers: (() => Response)[]) {
  const send = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => (answers.length > 1 ? answers.shift()! : answers[0])());
  vi.stubGlobal("fetch", send);
  return send;
}

beforeEach(async () => {
  calls.length = 0;
  current = { data: { session: null }, error: null };
  installed = { data: { session: { access_token: "t" }, user: { app_metadata: { premuri_demo: true } } }, error: null };
  window.sessionStorage.clear();
  window.history.replaceState({}, "", "/console/demo");
  vi.stubEnv("VITE_SUPABASE_URL", "https://project.example");
  await i18n.changeLanguage("tr");
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("the request for a demo session", () => {
  it("posts an empty body without credentials and returns the token", async () => {
    const send = serve(() => answer(200, TOKEN));
    expect(await requestDemoToken()).toEqual({ ok: true, accessToken: "demo-token" });
    const [url, init] = send.mock.calls[0];
    expect(url).toBe(URL);
    expect(init).toMatchObject({ method: "POST", body: "{}", credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" });
    expect(new Headers(init?.headers).has("Authorization")).toBe(false);
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    ["429", () => answer(429, { error: "TOO_MANY_ATTEMPTS" }), "tooMany"],
    ["503 DISABLED", () => answer(503, { error: "DISABLED" }), "disabled"],
    ["503 UNAVAILABLE", () => answer(503, { error: "UNAVAILABLE" }), "unavailable"],
    ["503 BUSY", () => answer(503, { error: "BUSY" }, { "Retry-After": "5" }), "busy"],
    ["400", () => answer(400, { error: "INVALID_REQUEST" }), "unavailable"],
    ["a 503 without a body", () => new Response("", { status: 503 }), "unavailable"],
    ["an answer it does not know", () => answer(500), "unavailable"],
    ["a 200 without a token", () => answer(200, { expires_at: 1 }), "unavailable"],
    ["a 200 with an empty token", () => answer(200, { access_token: "", expires_at: 1 }), "unavailable"],
    ["a 200 without an expiry", () => answer(200, { access_token: "x" }), "unavailable"],
    ["a token on a refused answer", () => answer(503, TOKEN), "unavailable"],
  ])("reads %s", async (_name, reply, failure) => {
    serve(reply);
    expect(await requestDemoToken()).toMatchObject({ ok: false, failure });
  });

  it("reads a lost connection and a missing project address as unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    expect(await requestDemoToken()).toMatchObject({ ok: false, failure: "unavailable" });
    vi.stubEnv("VITE_SUPABASE_URL", "");
    const send = serve(() => answer(200, TOKEN));
    expect(await requestDemoToken()).toMatchObject({ ok: false, failure: "unavailable" });
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    ["5", 5000],
    ["0.05", 50],
    ["600", 30_000],
    ["soon", DEMO_BUSY_RETRY_MS],
    ["-3", DEMO_BUSY_RETRY_MS],
  ])("waits Retry-After %s as %i ms", async (header, ms) => {
    serve(() => answer(503, { error: "BUSY" }, { "Retry-After": header }));
    expect(await requestDemoToken()).toEqual({ ok: false, failure: "busy", retryAfterMs: ms });
  });

  it("waits the default when the server names no time", async () => {
    serve(() => answer(503, { error: "BUSY" }));
    expect(await requestDemoToken()).toEqual({ ok: false, failure: "busy", retryAfterMs: DEMO_BUSY_RETRY_MS });
  });
});

describe("the one automatic retry", () => {
  const busy = () => answer(503, { error: "BUSY" }, { "Retry-After": "0.02" });

  it("asks a second time only after a busy answer", async () => {
    const send = serve(busy, () => answer(200, TOKEN));
    expect(await requestDemoTokenPatiently()).toEqual({ ok: true, accessToken: "demo-token" });
    expect(send).toHaveBeenCalledTimes(2);
    const refused = serve(() => answer(429));
    expect(await requestDemoTokenPatiently()).toMatchObject({ ok: false, failure: "tooMany" });
    expect(refused).toHaveBeenCalledTimes(1);
  });

  it("returns the second busy answer without a third request", async () => {
    const send = serve(busy);
    expect(await requestDemoTokenPatiently()).toMatchObject({ ok: false, failure: "busy" });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("does not ask again for a page that was left meanwhile", async () => {
    const send = serve(busy, () => answer(200, TOKEN));
    expect(await requestDemoTokenPatiently(() => false)).toMatchObject({ ok: false, failure: "busy" });
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe("installing the demo session", () => {
  it("sets the token with the placeholder refresh token", async () => {
    expect(await installDemoSession("demo-token")).toBe("installed");
    expect(calls).toEqual([{ name: "setSession", args: { access_token: "demo-token", refresh_token: DEMO_NO_REFRESH } }]);
    expect(DEMO_NO_REFRESH).not.toBe("");
  });

  it("never replaces a session that is already in the tab", async () => {
    current = { data: { session: { access_token: "real" } }, error: null };
    expect(await installDemoSession("demo-token")).toBe("occupied");
    expect(calls).toEqual([]);
  });

  it.each([
    ["no mark", { app_metadata: {} }],
    ["a mark the user could write", { app_metadata: {}, user_metadata: { premuri_demo: true } }],
    ["a mark that is not `true`", { app_metadata: { premuri_demo: "true" } }],
  ])("drops a session whose account carries %s, in this tab only", async (_name, user) => {
    installed = { data: { session: { access_token: "t" }, user }, error: null };
    expect(await installDemoSession("demo-token")).toBe("failed");
    expect(calls.at(-1)).toEqual({ name: "signOut", args: { scope: "local" } });
  });

  it("fails when Auth refuses the token or the client throws", async () => {
    installed = { data: { session: null, user: null }, error: new Error("invalid JWT") };
    expect(await installDemoSession("demo-token")).toBe("failed");
    auth.setSession = async () => Promise.reject(new Error("offline"));
    expect(await installDemoSession("demo-token")).toBe("failed");
    auth.setSession = async (args: unknown) => {
      calls.push({ name: "setSession", args });
      return installed;
    };
  });
});

/** DESIGN-DEMO-ENTRY "DE01" row 1, repeated with this repository's own supabase-js. */
describe("a session without a refresh token, in the real client", () => {
  const b64 = (value: unknown) => btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  const jwt = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "u-demo", exp: expiresAt, aal: "aal2", amr: [{ method: "totp", timestamp: 1 }], role: "authenticated" })}.c2ln`;
  const user = { id: "u-demo", aud: "authenticated", email: "demo@example.com", app_metadata: { premuri_demo: true }, user_metadata: {}, created_at: "2026-12-26T00:00:00Z" };
  const requests: string[] = [];
  const backend = async (input: string | URL | Request): Promise<Response> => {
    const url = String(input instanceof Request ? input.url : input);
    requests.push(url);
    if (url.includes("/auth/v1/user")) return answer(200, user);
    if (url.includes("grant_type=refresh_token")) return answer(400, { code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token: Refresh Token Not Found" });
    return answer(404);
  };
  const open = () => {
    const kept = new Map<string, string>();
    const storage = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) };
    const client = createClient("https://project.example", "anon", { global: { fetch: backend }, auth: { storage, storageKey: "pc.auth.test", persistSession: true, autoRefreshToken: false, detectSessionInUrl: false } });
    const events: string[] = [];
    client.auth.onAuthStateChange((event) => void events.push(event));
    return { client, events };
  };

  it("holds an aal2 session for the life of its token, and ends with SIGNED_OUT at the first refresh after it", async () => {
    requests.length = 0;
    const { client, events } = open();
    const set = await client.auth.setSession({ access_token: jwt, refresh_token: DEMO_NO_REFRESH });
    expect(set.error?.message ?? null).toBeNull();
    expect(set.data.user?.app_metadata.premuri_demo).toBe(true);
    expect((await client.auth.mfa.getAuthenticatorAssuranceLevel()).data?.currentLevel).toBe("aal2");
    expect((await client.auth.getSession()).data.session?.access_token).toBe(jwt);

    /* While the token is valid, this client keeps the session through a refused refresh (differs from DE01 row 1). */
    const early = await client.auth.refreshSession();
    expect(early.error).not.toBeNull();
    expect(requests.some((url) => url.includes("grant_type=refresh_token"))).toBe(true);
    expect((await client.auth.getSession()).data.session?.access_token).toBe(jwt);
    expect(events).not.toContain("SIGNED_OUT");

    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime((expiresAt + 600) * 1000);
      expect((await client.auth.getSession()).data.session).toBeNull();
      expect(events).toContain("SIGNED_OUT");
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses an empty refresh token, so the placeholder cannot be empty", async () => {
    const { client } = open();
    const set = await client.auth.setSession({ access_token: jwt, refresh_token: "" });
    expect(set.error).not.toBeNull();
    expect(set.data.session).toBeNull();
  });
});

describe("/console/demo", () => {
  const refresh = vi.fn(async () => undefined);
  const page = (status: AuthStatus = "signedOut") => {
    refresh.mockClear();
    return render(
      <AuthContext value={{ ...SIGNED_OUT, status, refresh }}>
        <DemoEntryPage />
      </AuthContext>,
    );
  };
  /* The layout around the step has its own controls (language, theme); the step is what is under test. */
  const step = () => within(screen.getByRole("main"));
  const TEXTS = {
    tr: {
      tooMany: "Kısa sürede çok fazla deneme yapıldı. Biraz sonra yeniden deneyin.",
      unavailable: "Demo şu anda açılamıyor. Birkaç dakika sonra yeniden deneyin ya da teklif formunu doldurun.",
      disabled: "Demo şu anda kapalı. Size özel bir sunum için teklif formunu doldurun.",
      signedIn: "Bu tarayıcıda açık bir panel oturumu var. Demoyu açmak için önce çıkış yapın.",
      loading: "Demo hazırlanıyor…",
      retry: "Yeniden dene",
      back: "Kurumsal sayfaya dön",
      href: "/kurumsal",
    },
    en: {
      tooMany: "Too many attempts in a short time. Please try again later.",
      unavailable: "The demo can't be opened right now. Try again in a few minutes or fill in the request form.",
      disabled: "The demo is closed at the moment. Fill in the request form for a guided tour.",
      signedIn: "A console session is open in this browser. Sign out first to open the demo.",
      loading: "Preparing the demo…",
      retry: "Try again",
      back: "Back to the organizations page",
      href: "/enterprise",
    },
  } as const;

  it("shows that it is working, then opens the console with the session", async () => {
    let release: (value: Response) => void = () => undefined;
    const send = vi.fn(() => new Promise<Response>((resolve) => (release = resolve)));
    vi.stubGlobal("fetch", send);
    const { container } = page();
    expect(await screen.findByText(TEXTS.tr.loading)).toBeTruthy();
    expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(step().queryByRole("button")).toBeNull();
    expect(document.title).toBe("Panel demosu · Premuri Konsol");

    release(answer(200, TOKEN));
    await waitFor(() => expect(window.location.pathname).toBe("/console"));
    expect(send).toHaveBeenCalledTimes(1);
    expect(calls).toEqual([{ name: "setSession", args: { access_token: "demo-token", refresh_token: DEMO_NO_REFRESH } }]);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(wasDemoOpened()).toBe(true);
  });

  it("does not ask before the tab's own session is known", () => {
    const send = serve(() => answer(200, TOKEN));
    page("loading");
    expect(send).not.toHaveBeenCalled();
  });

  describe.each(["tr", "en"] as const)("in %s", (language) => {
    const text = TEXTS[language];
    beforeEach(async () => void (await i18n.changeLanguage(language)));

    it.each([
      ["too many attempts", () => answer(429, { error: "TOO_MANY_ATTEMPTS" }), "tooMany"],
      ["unavailable", () => answer(503, { error: "UNAVAILABLE" }), "unavailable"],
      ["a bad request", () => answer(400, { error: "INVALID_REQUEST" }), "unavailable"],
    ] as const)("says %s, with a retry and the way back", async (_name, reply, key) => {
      serve(reply);
      page();
      expect((await screen.findByRole("alert")).textContent).toContain(text[key]);
      expect(screen.getByRole("button", { name: text.retry })).toBeTruthy();
      expect(screen.getByRole("link", { name: text.back }).getAttribute("href")).toBe(text.href);
      expect(calls).toEqual([]);
      expect(wasDemoOpened()).toBe(false);
      expect(window.location.pathname).toBe("/console/demo");
    });

    it("says that the demo is closed, without a retry", async () => {
      const send = serve(() => answer(503, { error: "DISABLED" }));
      page();
      expect((await screen.findByRole("alert")).textContent).toContain(text.disabled);
      expect(step().queryByRole("button")).toBeNull();
      expect(screen.getByRole("link", { name: text.back }).getAttribute("href")).toBe(text.href);
      expect(send).toHaveBeenCalledTimes(1);
    });

    it("asks nothing and changes nothing while a session is open", async () => {
      const send = serve(() => answer(200, TOKEN));
      page("signedIn");
      expect(await screen.findByText(text.signedIn)).toBeTruthy();
      expect(step().getByRole("link").getAttribute("href")).toBe("/console");
      expect(step().queryByRole("button")).toBeNull();
      expect(send).not.toHaveBeenCalled();
      expect(calls).toEqual([]);
      expect(wasDemoOpened()).toBe(false);
    });
  });

  it("tries once more by itself after the server's wait when it is busy", async () => {
    const send = serve(() => answer(503, { error: "BUSY" }, { "Retry-After": "0.2" }), () => answer(200, TOKEN));
    page();
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    /* Still waiting: neither a message nor a second request before the time the server named. */
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(send).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText(TEXTS.tr.loading)).toBeTruthy();
    await waitFor(() => expect(window.location.pathname).toBe("/console"));
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("stops after that one retry and says the demo cannot be opened", async () => {
    const send = serve(() => answer(503, { error: "BUSY" }, { "Retry-After": "0.05" }));
    page();
    expect((await screen.findByRole("alert")).textContent).toContain(TEXTS.tr.unavailable);
    expect(send).toHaveBeenCalledTimes(2);
    await new Promise((resolve) => setTimeout(resolve, 120));
    expect(send).toHaveBeenCalledTimes(2);
    expect(calls).toEqual([]);
  });

  it("asks again when the visitor retries", async () => {
    const send = serve(() => answer(429, { error: "TOO_MANY_ATTEMPTS" }), () => answer(200, TOKEN));
    page();
    (await screen.findByRole("button", { name: TEXTS.tr.retry })).click();
    await waitFor(() => expect(window.location.pathname).toBe("/console"));
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("says unavailable and stays when the token cannot be installed", async () => {
    serve(() => answer(200, TOKEN));
    installed = { data: { session: null, user: null }, error: new Error("invalid JWT") };
    page();
    expect((await screen.findByRole("alert")).textContent).toContain(TEXTS.tr.unavailable);
    expect(refresh).not.toHaveBeenCalled();
    expect(wasDemoOpened()).toBe(false);
    expect(window.location.pathname).toBe("/console/demo");
  });

  it("keeps a session that appeared in the tab while the request ran", async () => {
    serve(() => answer(200, TOKEN));
    current = { data: { session: { access_token: "real" } }, error: null };
    page();
    expect(await screen.findByText(TEXTS.tr.signedIn)).toBeTruthy();
    expect(calls).toEqual([]);
    expect(wasDemoOpened()).toBe(false);
  });
});
