import type { Session } from "@supabase/supabase-js";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IDLE_TIMEOUT_MS } from "../auth/useIdleTimeout";
import { createFake } from "./fakeSupabase";
import { membership } from "./fixtures";
import { memberRow, patientRow } from "./rows";

let fake = createFake();
const signOuts: unknown[] = [];
const listFactors = vi.fn(async () => ({ data: { all: [{ id: "f1", factor_type: "totp", status: "verified" }] }, error: null }));
const auth = {
  onAuthStateChange: (listener: (event: string, session: null) => void) => {
    window.setTimeout(() => listener("INITIAL_SESSION", null), 0);
    return { data: { subscription: { unsubscribe: () => undefined } } };
  },
  signOut: async (args: unknown) => {
    signOuts.push(args);
    return { error: null };
  },
  mfa: { listFactors },
};
vi.mock("../services/supabase", () => ({ getSupabase: () => Object.assign(fake.client, { auth }), ConsoleConfigError: class ConsoleConfigError extends Error {} }));
const { renderConsole } = await import("./renderConsole");
const { default: ConsoleRoot } = await import("../ConsoleRoot");
const { AuthContext, SIGNED_OUT } = await import("../auth/authContext");
const { EMPTY_ORG_STATE, OrgContext } = await import("../auth/orgContext");
const { useDemoExpiry } = await import("../auth/useDemoExpiry");
const { LoginArea } = await import("../routes/LoginArea");
const { recallEmail } = await import("../routes/login/emailMemory");
const { DEMO_ENTRY_PATH, enterpriseHref, PATHS, safeNext } = await import("../routes/paths");
const { DEMO_NO_REFRESH, noteDemoOpened, wasDemoOpened } = await import("../services/demoEntry");
const { default: i18n } = await import("../../i18n");

type AuthValue = Partial<typeof SIGNED_OUT>;
type OrgValue = Partial<typeof EMPTY_ORG_STATE>;
const DEMO = { isDemo: true, demoResetsAt: null } as const;
const SIGNED_IN: AuthValue = { status: "signedIn", userId: "u-me", email: "demo@premuri.example", currentAal: "aal2", nextAal: "aal2" };
const step = () => within(screen.getByRole("main"));

function loginArea(path: string, authValue: AuthValue, orgValue: OrgValue = {}) {
  window.history.replaceState({}, "", path);
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext value={{ ...SIGNED_OUT, ...authValue }}>
        <OrgContext value={{ ...EMPTY_ORG_STATE, ...orgValue }}>
          <LoginArea path={path.split("?")[0]} />
        </OrgContext>
      </AuthContext>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  signOuts.length = 0;
  listFactors.mockClear();
  window.sessionStorage.clear();
  await i18n.changeLanguage("tr");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the demo door among the console addresses", () => {
  it("opens outside the guards: a visitor without a session stays on it", async () => {
    window.history.replaceState({}, "", DEMO_ENTRY_PATH);
    render(<ConsoleRoot />);
    expect(await screen.findByRole("heading", { level: 1, name: "Panel demosu" })).toBeTruthy();
    await screen.findByRole("alert");
    expect(window.location.pathname).toBe("/console/demo");
  });

  it("is never a place to return to after a sign-in", () => {
    expect(safeNext("/console/demo")).toBe(PATHS.home);
    expect(safeNext("/console/demo?x=1")).toBe(PATHS.home);
    expect(safeNext("/console/patients")).toBe("/console/patients");
  });

  it("is not one of the pages a role opens", () => {
    expect(Object.values(PATHS)).not.toContain(DEMO_ENTRY_PATH);
  });

  it("names the page for organisations in the visitor's language", () => {
    expect([enterpriseHref("tr"), enterpriseHref("tr-TR"), enterpriseHref("en"), enterpriseHref("de")]).toEqual(["/kurumsal", "/kurumsal", "/enterprise", "/enterprise"]);
  });
});

describe("the end of a demo session's token", () => {
  const session = (expiresAt: number, refreshToken: string) => ({ access_token: "t", refresh_token: refreshToken, expires_at: expiresAt, user: { id: "u-demo" } }) as unknown as Session;
  const NOW = new Date("2026-12-26T10:00:00Z");
  const at = (seconds: number) => Math.floor(NOW.getTime() / 1000) + seconds;

  beforeEach(() => void vi.useFakeTimers({ now: NOW }));

  it("signs this tab out, with local scope, at the moment the token runs out", async () => {
    renderHook(() => useDemoExpiry(session(at(600), DEMO_NO_REFRESH)));
    await act(() => vi.advanceTimersByTimeAsync(599_000));
    expect(signOuts).toEqual([]);
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(signOuts).toEqual([{ scope: "local" }]);
  });

  it("signs out at once when the token is already past", async () => {
    renderHook(() => useDemoExpiry(session(at(-5), DEMO_NO_REFRESH)));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(signOuts).toEqual([{ scope: "local" }]);
  });

  it("never touches a session that can refresh, nor a tab without a session", async () => {
    renderHook(() => useDemoExpiry(session(at(600), "a-real-refresh-token")));
    renderHook(() => useDemoExpiry(null));
    await act(() => vi.advanceTimersByTimeAsync(3_600_000));
    expect(signOuts).toEqual([]);
  });

  it("stops waiting when the session leaves first", async () => {
    const hook = renderHook(({ value }: { value: Session | null }) => useDemoExpiry(value), { initialProps: { value: session(at(600), DEMO_NO_REFRESH) as Session | null } });
    hook.rerender({ value: null });
    await act(() => vi.advanceTimersByTimeAsync(3_600_000));
    expect(signOuts).toEqual([]);
  });
});

describe("the login page after a demo", () => {
  it("says that the demo session has ended, offers it again and forgets the note", async () => {
    noteDemoOpened();
    loginArea("/console/login?next=%2Fconsole%2Fpatients", { status: "signedOut" });
    expect(await screen.findByRole("heading", { level: 1, name: "Demo oturumu sona erdi." })).toBeTruthy();
    expect(step().getByRole("link", { name: "Demoyu yeniden aç" }).getAttribute("href")).toBe("/console/demo");
    expect(step().getByRole("link", { name: "Kurumsal sayfaya dön" }).getAttribute("href")).toBe("/kurumsal");
    expect(screen.queryByLabelText("İş e-postası")).toBeNull();
    expect(document.title).toBe("Demo oturumu sona erdi. · Premuri Konsol");
    await waitFor(() => expect(wasDemoOpened()).toBe(false));
  });

  it("says it in English, with the English page for organisations", async () => {
    await i18n.changeLanguage("en");
    noteDemoOpened();
    loginArea("/console/login", { status: "signedOut" });
    expect(await screen.findByRole("heading", { level: 1, name: "The demo session has ended." })).toBeTruthy();
    expect(step().getByRole("link", { name: "Open the demo again" }).getAttribute("href")).toBe("/console/demo");
    expect(step().getByRole("link", { name: "Back to the organizations page" }).getAttribute("href")).toBe("/enterprise");
  });

  it("gives the login form to someone who has an account", async () => {
    noteDemoOpened();
    loginArea("/console/login", { status: "signedOut" });
    fireEvent.click(await screen.findByRole("button", { name: "Kurum hesabıyla giriş yap" }));
    expect(await screen.findByLabelText("İş e-postası")).toBeTruthy();
    expect(screen.queryByText("Demo oturumu sona erdi.")).toBeNull();
  });

  it("shows the usual form when no demo was open in the tab", async () => {
    loginArea("/console/login", { status: "signedOut" });
    expect(await screen.findByLabelText("İş e-postası")).toBeTruthy();
    expect(screen.queryByText("Demo oturumu sona erdi.")).toBeNull();
  });

  it("waits for the session to be known, and keeps the note while a session is open", async () => {
    noteDemoOpened();
    const view = loginArea("/console/login", { status: "loading" });
    expect(screen.queryByText("Demo oturumu sona erdi.")).toBeNull();
    expect(screen.queryByLabelText("İş e-postası")).toBeNull();
    view.unmount();
    loginArea("/console/login", SIGNED_IN);
    expect(await screen.findByLabelText("İş e-postası")).toBeTruthy();
    expect(screen.queryByText("Demo oturumu sona erdi.")).toBeNull();
    expect(wasDemoOpened()).toBe(true);
  });
});

describe("the account steps for the shared demo account", () => {
  const demoOrg: OrgValue = { status: "ready", memberships: [membership({ ...DEMO, role: "manager" })] };
  const realOrg: OrgValue = { status: "ready", memberships: [membership({ role: "manager" })] };

  it.each([PATHS.reset, PATHS.mfaSetup, PATHS.backupCodes])("sends a demo session away from %s", async (path) => {
    loginArea(path, SIGNED_IN, demoOrg);
    await waitFor(() => expect(window.location.pathname).toBe("/console"));
    expect(screen.queryByLabelText(/şifre/i)).toBeNull();
  });

  it("shows nothing of the step until the memberships are known", () => {
    loginArea(PATHS.reset, SIGNED_IN, { status: "loading" });
    expect(step().queryByRole("heading")).toBeNull();
    expect(window.location.pathname).toBe(PATHS.reset);
  });

  it("leaves the new-password step as it is for every other session", async () => {
    loginArea(PATHS.reset, SIGNED_IN, realOrg);
    expect(await screen.findByRole("heading", { level: 1, name: "Yeni şifre belirleyin" })).toBeTruthy();
    cleanup();
    /* A recovery link before the second step: the membership list answers nothing yet. */
    loginArea(PATHS.reset, { ...SIGNED_IN, currentAal: "aal1" }, { status: "ready", memberships: [] });
    expect(await screen.findByRole("heading", { level: 1, name: "Yeni şifre belirleyin" })).toBeTruthy();
    cleanup();
    loginArea(PATHS.reset, { status: "signedOut" });
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});

describe("leaving the console", () => {
  /* The way out is in the account menu of the top bar. */
  const signOutButton = async () => {
    fireEvent.click(await screen.findByRole("button", { name: /^Kurum ve hesap/ }));
    return screen.findByRole("menuitem", { name: "Çıkış yap" });
  };

  it("signs a demo visitor out of this tab only and lands on 'the demo has ended'", async () => {
    noteDemoOpened();
    window.sessionStorage.setItem("pc.org", "o1");
    await renderConsole("/console/patients", "manager", DEMO);
    fireEvent.click(await signOutButton());
    await waitFor(() => expect(window.location.pathname).toBe("/console/login"));
    expect(window.location.search).toBe("");
    expect(signOuts).toEqual([{ scope: "local" }]);
    expect(wasDemoOpened()).toBe(true);
  });

  it("keeps the sign-out of every other organisation as it was", async () => {
    await renderConsole("/console/patients", "manager");
    fireEvent.click(await signOutButton());
    await waitFor(() => expect(window.location.pathname).toBe("/console/login"));
    expect(window.location.search).toBe("?reason=signout");
    expect(signOuts).toEqual([{ scope: "local" }]);
  });

  it("does not keep the shared account's address after an idle demo", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date("2026-12-26T09:00:00Z") });
    fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım")];
    await renderConsole("/console/patients", "manager", DEMO);
    await screen.findAllByText("Hatice Yıldırım");
    vi.setSystemTime(Date.now() + IDLE_TIMEOUT_MS);
    fireEvent.pointerMove(window);
    await waitFor(() => expect(window.location.pathname).toBe("/console/login"));
    expect(window.location.search).toBe("");
    expect(recallEmail()).toBe("");
    expect(signOuts).toEqual([{ scope: "local" }]);
  });

  it("still remembers the address of a real user who sat idle", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date("2026-12-26T09:00:00Z") });
    fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım")];
    await renderConsole("/console/patients", "manager");
    await screen.findAllByText("Hatice Yıldırım");
    vi.setSystemTime(Date.now() + IDLE_TIMEOUT_MS);
    fireEvent.pointerMove(window);
    await waitFor(() => expect(window.location.pathname).toBe("/console/login"));
    expect(window.location.search).toContain("reason=timeout");
    expect(recallEmail()).toBe("deniz@kurum.com.tr");
  });
});

describe("Settings › Security in a demo organisation", () => {
  const open = async (org: Partial<ReturnType<typeof membership>>) => {
    fake.state.tables.organizations = [{ id: "o1", name: "Sarmaşık Evde Bakım", timezone: "Europe/Istanbul" }];
    fake.state.tables.org_members = [memberRow("deniz", "owner")];
    await renderConsole("/console/settings", "manager", org);
    return within(await screen.findByRole("region", { name: "Güvenlik" }));
  };

  it("offers no password, second-step or backup-code action and reads nothing of the account", async () => {
    const card = await open(DEMO);
    expect(card.getByText("Demo kurumunda değişiklik kaydedilmez.")).toBeTruthy();
    expect(card.getByText(/ortak bir ziyaretçi hesabıyla/)).toBeTruthy();
    expect(card.queryByRole("button")).toBeNull();
    expect(card.queryByRole("link")).toBeNull();
    expect(card.queryByText("İki adımlı doğrulama")).toBeNull();
    expect(card.queryByText(/Yedek kod/)).toBeNull();
    expect(listFactors).not.toHaveBeenCalled();
  });

  it("is unchanged in every other organisation", async () => {
    const card = await open({});
    expect(await card.findByText("Açık · doğrulama uygulaması")).toBeTruthy();
    expect(card.getByRole("button", { name: "Yedek kod oluştur" })).toBeTruthy();
    expect(card.getByRole("link", { name: "Şifre sıfırlama bağlantısı iste" }).getAttribute("href")).toBe("/console/login/forgot");
    expect(listFactors).toHaveBeenCalled();
  });
});
