import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminRoot } from "../AdminRoot";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { adminI18n } from "../i18n";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signOut: vi.fn(),
  signInWithPassword: vi.fn(),
  signInWithOtp: vi.fn(),
  mfa: { getAuthenticatorAssuranceLevel: vi.fn(), listFactors: vi.fn(), enroll: vi.fn(), unenroll: vi.fn(), challengeAndVerify: vi.fn() },
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth }) }));

const reply = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body)));
const api = vi.fn();

function signedIn(level: "aal1" | "aal2") {
  auth.getSession.mockResolvedValue({ data: { session: { access_token: "t" } }, error: null });
  auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: level }, error: null });
}

beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://project.example.test");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "anon-test");
  vi.stubGlobal("fetch", api);
  api.mockReset();
  auth.signOut.mockResolvedValue({ error: null });
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("the gate", () => {
  const submitPassword = async () => {
    render(<AdminRoot />);
    fireEvent.change(await screen.findByLabelText("E-posta"), { target: { value: " Yonetici@Example.test " } });
    fireEvent.change(screen.getByLabelText("Şifre"), { target: { value: "test-only-value" } });
    fireEvent.click(screen.getByRole("button", { name: "Giriş yap" }));
  };

  it("signs in with e-mail and password and never sends an e-mail code", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: null });
    await submitPassword();
    await vi.waitFor(() => expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "yonetici@example.test", password: "test-only-value" }));
    expect(auth.signInWithOtp).not.toHaveBeenCalled();
    expect(api).not.toHaveBeenCalled();
  });

  it("does not say whether the address or the password was wrong", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { status: 400, code: "invalid_credentials" } });
    await submitPassword();
    await screen.findByText("E-posta ya da şifre yanlış.");
  });

  it("says that the authenticator code was wrong", async () => {
    signedIn("aal1");
    auth.mfa.listFactors.mockResolvedValue({ data: { all: [{ id: "f", factor_type: "totp", status: "verified" }] }, error: null });
    auth.mfa.challengeAndVerify.mockResolvedValue({ error: { status: 422, code: "mfa_verification_failed" } });
    render(<AdminRoot />);
    const field = await screen.findByLabelText("Doğrulama kodu");
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect(screen.getByRole("button", { name: "Doğrula" })).toBeTruthy();
    fireEvent.change(field, { target: { value: "123456" } });
    await screen.findByText("Kod yanlış ya da süresi dolmuş.");
  });

  it("opens no screen and calls no server with one step only", async () => {
    signedIn("aal1");
    auth.mfa.listFactors.mockResolvedValue({ data: { all: [{ id: "f", factor_type: "totp", status: "verified" }] }, error: null });
    render(<AdminRoot />);
    await screen.findByLabelText("Doğrulama kodu");
    expect(screen.queryByText("Denetim kaydı")).toBeNull();
    expect(api).not.toHaveBeenCalled();
  });

  it.each([
    ["DISABLED", "Panel kapalı"],
    ["NOT_ADMIN", "Bu hesap yönetici değil"],
  ])("shows only a message on %s", async (error, title) => {
    signedIn("aal2");
    api.mockImplementation(() => reply({ success: false, error }));
    render(<AdminRoot />);
    await screen.findByText(title);
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("shows the audit log to an admin", async () => {
    window.history.replaceState(null, "", "/kayit");
    signedIn("aal2");
    const entry = { id: 7, at: "2027-02-14T09:00:00Z", adminEmail: "a@example.test", action: "session.me", phase: "read", targetType: null, targetId: null, reason: null };
    api.mockImplementation((_url: string, init: RequestInit) => {
      const { action } = JSON.parse(String(init.body)) as { action: string };
      if (action === "session.me") return reply({ success: true, data: { email: "a@example.test", role: "owner" } });
      if (action === "audit.list") return reply({ success: true, data: { entries: [entry], nextBeforeId: 7 } });
      return reply({ success: true, data: { ok: true, checked: 1, brokenId: null } });
    });
    render(<AdminRoot />);
    await screen.findByRole("cell", { name: "Panele giriş" });
    expect(screen.getByRole("button", { name: "Daha eskileri göster" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Zinciri doğrula" }));
    await screen.findByText("Zincir sağlam: 1 kayıt denetlendi.");
    fireEvent.change(screen.getByLabelText("İşlem"), { target: { value: "audit.list" } });
    await waitFor(() => expect(api.mock.calls.some(([, init]) => String((init as RequestInit).body).includes('"input":{"action":"audit.list"}'))).toBe(true));
  });
});

describe("ConfirmDialog", () => {
  it("offers the action only after the exact phrase and a reason", () => {
    const onConfirm = vi.fn();
    render(
      <I18nextProvider i18n={adminI18n}>
        <ConfirmDialog title="Sil" description="Geri alınamaz." phrase="SİL" confirmLabel="Hesabı sil" onConfirm={onConfirm} onClose={vi.fn()} />
      </I18nextProvider>,
    );
    const button = screen.getByRole("button", { name: "Hesabı sil", hidden: true }) as HTMLButtonElement;
    fireEvent.change(screen.getByLabelText("Gerekçe"), { target: { value: " kullanıcı istedi " } });
    for (const wrong of ["sil", "SIL", "SİL "]) {
      fireEvent.change(screen.getByLabelText("Onaylamak için SİL yazın"), { target: { value: wrong } });
      expect(button.disabled).toBe(true);
    }
    fireEvent.change(screen.getByLabelText("Onaylamak için SİL yazın"), { target: { value: "SİL" } });
    fireEvent.click(button);
    expect(onConfirm).toHaveBeenCalledWith("kullanıcı istedi");
  });
});
