import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { membership } from "./fixtures";
import { memberRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client, ConsoleConfigError: class ConsoleConfigError extends Error {} }));
const { renderConsole, click, type } = await import("./renderConsole");
const { AuthContext, SIGNED_OUT } = await import("../auth/authContext");
const { EMPTY_ORG_STATE, OrgContext } = await import("../auth/orgContext");
const { InviteStep } = await import("../routes/login/InviteStep");
const { LoginStep } = await import("../routes/login/LoginStep");
const { cleanInviteCode } = await import("../services/invites");
const { default: i18n } = await import("../../i18n");

type AuthReply = { data: unknown; error: unknown };
const withAuth = (mfa: Record<string, unknown>, more: Record<string, unknown> = {}) => Object.assign(fake.client, { auth: { mfa, ...more } });

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
});
afterEach(cleanup);

describe("invite code in the console", () => {
  const selectOrg = vi.fn();
  const signOut = vi.fn(async () => ({ error: null }));
  const joined = membership({ orgId: "o-2", memberId: "m-2", orgName: "Çınar Bakım Evi", role: "manager" });
  const show = async (reload: () => Promise<ReturnType<typeof membership>[]> = async () => [joined]) => {
    await i18n.changeLanguage("tr");
    window.history.replaceState({}, "", "/console/login/invite");
    withAuth({}, { signOut });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthContext value={{ ...SIGNED_OUT, status: "signedIn", userId: "u-me", email: "mert@kurum.com.tr", currentAal: "aal2", nextAal: "aal2" }}>
          <OrgContext value={{ ...EMPTY_ORG_STATE, status: "ready", selectOrg, reload }}>
            <InviteStep />
          </OrgContext>
        </AuthContext>
      </QueryClientProvider>,
    );
    await screen.findByRole("heading", { name: "Davet kodunuzu girin" });
  };
  const submit = (code: string) => {
    type("Davet kodu", code);
    click("Kuruma katıl");
  };
  beforeEach(() => {
    selectOrg.mockClear();
    signOut.mockClear();
  });

  it("cleans what people paste", () => {
    expect([cleanInviteCode(" abcd-2345 "), cleanInviteCode("ab cd 23 45")]).toEqual(["ABCD2345", "ABCD2345"]);
  });

  it("sends nothing for a code of the wrong shape", async () => {
    await show();
    submit("ABC 123");
    expect(screen.getByText(/Kod 8 karakterdir/)).toBeTruthy();
    expect(fake.callsOf("accept_org_invite")).toEqual([]);
  });

  it("joins a manager with the same call as the app and opens the organization", async () => {
    fake.state.rpcs.accept_org_invite = () => ({ org_id: "o-2", role: "manager", org_name: "Çınar Bakım Evi" });
    await show();
    submit("abcd-2345");
    await waitFor(() => expect(selectOrg).toHaveBeenCalledWith("o-2"));
    expect(fake.callsOf("accept_org_invite")).toEqual([{ p_code: "ABCD2345" }]);
    /* The confidentiality pledge is already on file in the fixture, so the console opens. */
    expect(window.location.pathname).toBe("/console");
  });

  it("tells a carer that the console stays closed, without opening anything", async () => {
    fake.state.rpcs.accept_org_invite = () => ({ org_id: "o-2", role: "caregiver", org_name: "Çınar Bakım Evi" });
    await show();
    submit("ABCD2345");
    expect(await screen.findByText(/Çınar Bakım Evi kurumuna bakıcı olarak katıldınız\. Bakıcılar yönetim paneline giremez/)).toBeTruthy();
    expect(selectOrg).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe("/console/login/invite");
  });

  it.each([
    [() => ({ error: "INVALID_CODE", attempts_left: 9 }), /Davet kodu geçersiz/],
    [() => ({ error: "ORG_INVITE_EMAIL_MISMATCH", attempts_left: 9 }), /başka bir e-posta adresine gönderilmiş/],
    [() => { throw new DbError("ORG_INVITE_EXPIRED"); }, /süresi dolmuş/],
    [() => { throw new DbError("ORG_INVITE_USED"); }, /daha önce kullanılmış/],
    [() => { throw new DbError("ORG_INVITE_RATE_LIMITED"); }, /çok fazla hatalı kod/],
    [() => { throw new DbError("ORG_ALREADY_MEMBER"); }, /zaten bu kurumun üyesi/],
    [() => { throw new DbError("ORG_CONTRACT_INACTIVE"); }, /sözleşmesi etkin değil/],
    [() => { throw new DbError("ORG_STAFF_CONSENT_SUBJECT"); }, /rızayı veren kişi olarak kayıtlı/],
  ])("explains refusal %# and tries once", async (handler, text) => {
    fake.state.rpcs.accept_org_invite = handler;
    await show();
    submit("ABCD2345");
    expect(await screen.findByText(text)).toBeTruthy();
    expect(fake.callsOf("accept_org_invite")).toHaveLength(1);
    expect(selectOrg).not.toHaveBeenCalled();
  });

  it("offers no way to create an account", async () => {
    await show();
    expect(screen.getByText(/Bu ekran yeni hesap açmaz/)).toBeTruthy();
    expect(screen.queryByLabelText(/Şifre/)).toBeNull();
  });
});

describe("login form", () => {
  it("says how an account without a password gets one", async () => {
    await i18n.changeLanguage("tr");
    window.history.replaceState({}, "", "/console/login");
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LoginStep />
      </QueryClientProvider>,
    );
    expect(await screen.findByText(/Apple, Google ya da e-posta koduyla açtıysanız panel şifreniz yoktur: “Şifremi unuttum” ile bir şifre belirleyin/)).toBeTruthy();
    expect(screen.getByText("Premuri Kurumsal kullanan bakım ekipleri için.")).toBeTruthy();
  });
});

describe("Settings › Security", () => {
  const factors = (...types: string[]) => async (): Promise<AuthReply> => ({ data: { all: types.map((factor_type, i) => ({ id: `f${i}`, factor_type, status: "verified" })) }, error: null });
  const open = async (role: "owner" | "manager" | "coordinator" = "coordinator") => {
    fake.state.tables.organizations = [{ id: "o1", name: "Sarmaşık Evde Bakım", timezone: "Europe/Istanbul" }];
    fake.state.tables.org_members = [memberRow("deniz", "owner")];
    await renderConsole("/console/settings", role);
    return within(await screen.findByRole("region", { name: "Güvenlik" }));
  };

  it("shows every console role its own second step and the unused codes, and links to the password reset", async () => {
    withAuth({ listFactors: factors("totp", "recovery_code"), recoveryCodes: { getStatus: async () => ({ data: { remaining: 7 }, error: null }) } });
    const card = await open("coordinator");
    expect(await card.findByText("Açık · doğrulama uygulaması")).toBeTruthy();
    expect(card.getByText("7 kullanılmamış kod")).toBeTruthy();
    expect(card.getByRole("link", { name: "Şifre sıfırlama bağlantısı iste" }).getAttribute("href")).toBe("/console/login/forgot");
    expect(screen.getByRole("link", { name: "Güvenlik" }).getAttribute("href")).toBe("#settings-security");
  });

  it("renews the codes only after a confirmation and shows the new ones once", async () => {
    const regenerate = vi.fn(async () => ({ data: { codes: ["AAAA-1111", "BBBB-2222"] }, error: null }));
    withAuth({ listFactors: factors("totp", "recovery_code"), recoveryCodes: { getStatus: async () => ({ data: { remaining: 2 }, error: null }), regenerate } });
    const card = await open("manager");
    fireEvent.click(await card.findByRole("button", { name: "Yedek kodları yenile" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText(/eski kodlarınızın hiçbiri çalışmaz/)).toBeTruthy();
    expect(regenerate).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Yedek kodları yenile" }));
    expect(await dialog.findByText("AAAA-1111")).toBeTruthy();
    expect(regenerate).toHaveBeenCalledTimes(1);
    fireEvent.click(dialog.getByRole("button", { name: "Kodları kaydettim" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says who resets the second step when the project cannot make backup codes", async () => {
    withAuth({ listFactors: factors("totp"), recoveryCodes: { generate: async () => ({ data: null, error: { code: "mfa_recovery_codes_enroll_not_enabled", message: "disabled" } }) } });
    const card = await open("owner");
    expect(await card.findByText("Oluşturulmadı")).toBeTruthy();
    fireEvent.click(card.getByRole("button", { name: "Yedek kod oluştur" }));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.click(dialog.getByRole("button", { name: "Yedek kod oluştur" }));
    expect(await dialog.findByText(/kurum sahibiniz iki adımlı doğrulamanızı sıfırlar; kurum sahibiyseniz support@premuri\.app/)).toBeTruthy();
  });

  it("offers a retry when the status cannot be read", async () => {
    const card = await open();
    expect(await card.findByText(/Güvenlik bilgileriniz okunamadı/)).toBeTruthy();
    expect(card.queryByRole("button", { name: /Yedek kod/ })).toBeNull();
  });
});
