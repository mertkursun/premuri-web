import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { membership } from "./fixtures";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client, ConsoleConfigError: class ConsoleConfigError extends Error {} }));
vi.mock("../../config/publicEnv", async (load) => ({ ...(await load<object>()), edgeFunctionUrl: (name: string) => `https://api.test/${name}` }));
const { click, type } = await import("./renderConsole");
const { AuthContext, SIGNED_OUT } = await import("../auth/authContext");
const { EMPTY_ORG_STATE, OrgContext } = await import("../auth/orgContext");
const { JoinStep } = await import("../routes/login/JoinStep");
const { forgetJoin, pendingJoin } = await import("../services/joinInvite");
const { default: i18n } = await import("../../i18n");

const TOKEN = "a".repeat(43);
const open = { status: "open", orgName: "Çınar Bakım Evi", role: "owner", email: "sahip@example.test", hasAccount: false };
const joined = membership({ orgId: "o-2", memberId: "m-2", orgName: "Çınar Bakım Evi", role: "owner" });
const signIn = vi.fn(async () => ({ data: { session: { user: { id: "u-me" } } }, error: null }));
const signOut = vi.fn(async () => ({ error: null }));
const selectOrg = vi.fn();
const server = vi.fn<(body: Record<string, unknown>) => [number, unknown]>();
const sent = () => server.mock.calls.map(([body]) => body);

const show = async (session: object = {}, hash = `#t=${TOKEN}`, factors: unknown[] = []) => {
  await i18n.changeLanguage("tr");
  window.history.replaceState({}, "", `/console/login/join${hash}`);
  Object.assign(fake.client, {
    auth: { signInWithPassword: signIn, signOut, mfa: { listFactors: async () => ({ data: { all: factors, totp: factors }, error: null }) } },
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext value={{ ...SIGNED_OUT, status: "signedOut", ...session }}>
        <OrgContext value={{ ...EMPTY_ORG_STATE, status: "ready", selectOrg, reload: async () => [joined] }}>
          <JoinStep />
        </OrgContext>
      </AuthContext>
    </QueryClientProvider>,
  );
};
const aal2 = { status: "signedIn", userId: "u-me", email: "sahip@example.test", currentAal: "aal2", nextAal: "aal2" };
const fill = (password = "test-only-value-1", repeat = password) => {
  type("Ad soyad", "Ayşe Yılmaz");
  type("Şifre (en az 12 karakter)", password);
  type("Şifre (tekrar)", repeat);
};

beforeEach(() => {
  fake = createFake();
  forgetJoin();
  vi.clearAllMocks();
  server.mockImplementation((body) => (body.action === "lookup" ? [200, open] : [200, { ok: true, email: open.email }]));
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    const [status, body] = server(JSON.parse(String(init.body)) as Record<string, unknown>);
    return new Response(JSON.stringify(body), { status });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("invitation link", () => {
  it("takes the token out of the address and says who invited", async () => {
    await show();
    await screen.findByRole("heading", { name: "Hesabınızı oluşturun" });
    expect(screen.getByText(/Çınar Bakım Evi sizi .* Kurum sahibi/)).toBeTruthy();
    expect(window.location.hash).toBe("");
    expect(sent()).toEqual([{ action: "lookup", token: TOKEN }]);
  });

  it("opens the account and signs in with the invited address", async () => {
    await show();
    await screen.findByLabelText("Ad soyad");
    fill();
    click("Hesabımı oluştur");
    expect(screen.getByText("Devam etmek için bu kutuyu işaretleyin.")).toBeTruthy();
    expect(sent()).toHaveLength(1);
    screen.getByRole("checkbox").click();
    click("Hesabımı oluştur");
    await waitFor(() => expect(signIn).toHaveBeenCalledWith({ email: open.email, password: "test-only-value-1" }));
    expect(sent()[1]).toEqual({ action: "register", token: TOKEN, fullName: "Ayşe Yılmaz", password: "test-only-value-1", acceptsTerms: true });
  });

  it("sends nothing with a short or mistyped password", async () => {
    await show();
    await screen.findByLabelText("Ad soyad");
    screen.getByRole("checkbox").click();
    fill("kisa");
    click("Hesabımı oluştur");
    expect(screen.getByText("En az 12 karakterlik bir şifre seçin.")).toBeTruthy();
    fill("test-only-value-1", "test-only-value-2");
    click("Hesabımı oluştur");
    expect(screen.getByText(/İki şifre aynı değil/)).toBeTruthy();
    expect(sent()).toHaveLength(1);
  });

  it("asks for the password of an account that exists", async () => {
    server.mockReturnValue([200, { ...open, hasAccount: true }]);
    await show();
    await screen.findByRole("heading", { name: "Giriş yapıp daveti kabul edin" });
    expect(screen.queryByLabelText("Ad soyad")).toBeNull();
    type("Şifre", "test-only-value-1");
    click("Giriş yap");
    await waitFor(() => expect(signIn).toHaveBeenCalledOnce());
  });

  it.each([["used", /daha önce kullanılmış/], ["expired", /süresi dolmuş/], ["invalid", /geçersiz ya da iptal/]])("says when the link is %s", async (status, text) => {
    server.mockReturnValue([200, { status }]);
    await show();
    await screen.findByText(text);
    fireEvent.click(screen.getByRole("link", { name: "Giriş sayfasına git" }));
    expect(pendingJoin()).toBeNull();
  });

  it("asks the server nothing about a broken link", async () => {
    await show({}, "#t=short");
    await screen.findByText(/geçersiz ya da iptal/);
    expect(sent()).toEqual([]);
  });

  it("goes on to the second step, though the account belongs to no organization yet", async () => {
    await show({ ...aal2, currentAal: "aal1", nextAal: "aal1", refresh: async () => undefined });
    await waitFor(() => expect(window.location.pathname).toBe("/console/login/mfa-setup"));
    expect(signOut).not.toHaveBeenCalled();
    expect(pendingJoin()).toBe(TOKEN);
  });

  it("joins after the second step, forgets the link and opens the organization", async () => {
    fake.state.rpcs.accept_org_invite_link = () => ({ org_id: "o-2", role: "owner", org_name: "Çınar Bakım Evi" });
    await show(aal2);
    await waitFor(() => expect(selectOrg).toHaveBeenCalledWith("o-2"));
    expect(fake.callsOf("accept_org_invite_link")).toEqual([{ p_token: TOKEN }]);
    expect(pendingJoin()).toBeNull();
  });

  it("keeps the link when another account is signed in", async () => {
    fake.state.rpcs.accept_org_invite_link = () => {
      throw new DbError("ORG_INVITE_EMAIL_MISMATCH");
    };
    await show(aal2);
    await screen.findByText(/başka bir e-posta adresine gönderilmiş/);
    click("Farklı hesapla giriş");
    await waitFor(() => expect(signOut).toHaveBeenCalled());
    expect(window.location.pathname).toBe("/console/login/join");
    expect(pendingJoin()).toBe(TOKEN);
  });
});
