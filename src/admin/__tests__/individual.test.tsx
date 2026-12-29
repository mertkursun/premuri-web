import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adminI18n } from "../i18n";
import { Pages } from "../Pages";
import { AdminApiError, type AdminCall, type AdminRequest } from "../services/call";

const USER = "11111111-1111-4111-8111-111111111111";
const card = {
  userId: USER, fullName: "Ayşe Yılmaz", phone: null, language: "tr", timezone: "Europe/Istanbul",
  createdAt: "2027-01-01T00:00:00Z", hasPush: true, isAdmin: false, isDemo: false, marketingConsent: false, aiCredits: 0,
  device: null, trialEndsAt: null, addons: [], orgRoles: [],
  plan: { tier: "pro", source: "app_store", productId: "premuri_pro", expiresAt: null, willRenew: true },
  groups: [{ role: "admin", plan: "pro" }],
  account: { email: "ayse@example.test", lastSignInAt: null, providers: ["email"], isDemo: false },
};
const pendingRow = {
  id: "p1", kind: "account_delete", userId: USER, fullName: "Ayşe Yılmaz", newEmail: null, reason: "kendi istedi",
  status: "scheduled", errorCode: null, executeAfter: "2027-02-04T10:00:00Z", notifiedAt: null,
};
const preview = { groupsDeleted: 1, groupsTransferred: 0, groupsLeft: 2, blockers: [] as string[], warnings: [] as string[], hasApple: false };

let replies: Record<string, unknown> = {};
const call = vi.fn(async (request: AdminRequest) => {
  const reply = replies[request.action] ?? {};
  if (reply instanceof Error) throw reply;
  return reply;
});
const sent = (action: string) => call.mock.calls.map(([request]) => request).filter((request) => request.action === action);

function open(path: string) {
  window.history.replaceState(null, "", path);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <I18nextProvider i18n={adminI18n}>
      <QueryClientProvider client={client}>
        <Pages call={call as unknown as AdminCall} email="a@example.test" onSignOut={vi.fn()} />
      </QueryClientProvider>
    </I18nextProvider>,
  );
}

const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name, hidden: true }));
const confirmButton = (name: string) =>
  within(screen.getByRole("dialog", { hidden: true })).getByRole("button", { name, hidden: true }) as HTMLButtonElement;

beforeEach(() => {
  call.mockClear();
  replies = {
    "users.find": { userId: USER },
    "users.card": card,
    "pending.list": { rows: [] },
    "pending.delete_preview": preview,
    "grants.give": { synced: true },
    "subscriptions.list": { total: 1, rows: [{ userId: USER, tier: "pro", store: "app_store", productId: null, expiresAt: null, willRenew: true, isTrial: true }] },
    "subscriptions.payments": { grossUsd: 10, netUsd: 7, netUnknown: 1, byCurrency: [], events: [], ledgerStartsAt: null },
  };
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
});
afterEach(cleanup);

describe("finding a user", () => {
  it("searches by exact e-mail and opens the card", async () => {
    open("/kullanicilar");
    type("E-posta ya da hesap kimliği", "ayşe");
    click("Ara");
    expect(screen.getByText("Tam bir e-posta adresi ya da hesap kimliği yazın.")).toBeTruthy();
    expect(sent("users.find")).toHaveLength(0);
    type("E-posta ya da hesap kimliği", " ayse@example.test ");
    click("Ara");
    await screen.findByRole("heading", { name: "Ayşe Yılmaz" });
    expect(sent("users.find")[0].input).toEqual({ email: "ayse@example.test" });
  });

  it("says when nobody matches", async () => {
    replies["users.find"] = { userId: null };
    open("/kullanicilar");
    type("E-posta ya da hesap kimliği", "yok@example.test");
    click("Ara");
    await screen.findByText("Bu bilgiyle bir hesap bulunamadı.");
  });

  it("shows the server's refusal with a retry", async () => {
    replies["users.card"] = new AdminApiError("NOT_FOUND");
    open(`/kullanicilar/${USER}`);
    await screen.findByText("Kayıt bulunamadı. Listeyi yenileyin.");
    expect(screen.getByRole("button", { name: "Yeniden dene" })).toBeTruthy();
  });
});

describe("support actions", () => {
  it("needs a reason, then gives access for the typed number of days", async () => {
    open(`/kullanicilar/${USER}`);
    await screen.findByRole("heading", { name: "Ayşe Yılmaz" });
    click("Ücretsiz Pro / Plus tanımla");
    expect(confirmButton("Ücretsiz Pro / Plus tanımla").disabled).toBe(true);
    type("Gerekçe", "telafi");
    fireEvent.click(confirmButton("Ücretsiz Pro / Plus tanımla"));
    await screen.findByText("İşlem yapıldı.");
    expect(sent("grants.give")[0]).toEqual({ action: "grants.give", input: { userId: USER, entitlement: "pro", days: 30 }, reason: "telafi" });
  });

  it("offers nothing on a demo account", async () => {
    replies["users.card"] = { ...card, isDemo: true };
    open(`/kullanicilar/${USER}`);
    await screen.findByText("Demo hesabı salt okunurdur.");
    expect(screen.queryByRole("button", { name: "Hesabı sil" })).toBeNull();
  });

  it("plans a deletion only after the e-mail is typed, with counts and the store warning", async () => {
    open(`/kullanicilar/${USER}`);
    await screen.findByRole("heading", { name: "Ayşe Yılmaz" });
    click("Hesabı sil");
    await screen.findByText("Silinecek grup");
    expect(screen.getByText(/Mağaza aboneliği hesap silinince iptal OLMAZ/)).toBeTruthy();
    type("Gerekçe", "kendi istedi");
    expect(confirmButton("Hesabı sil").disabled).toBe(true);
    type(/ayse@example\.test/, "ayse@example.test");
    fireEvent.click(confirmButton("Hesabı sil"));
    await waitFor(() => expect(sent("pending.schedule_delete")).toHaveLength(1));
    expect(sent("pending.schedule_delete")[0].input).toMatchObject({ userId: USER, confirmEmail: "ayse@example.test", channel: "email" });
  });

  it("deletes the only owner of an organisation at once, after a warning", async () => {
    replies["pending.delete_preview"] = { ...preview, warnings: ["ORG_SOLE_OWNER"] };
    open(`/kullanicilar/${USER}`);
    await screen.findByRole("heading", { name: "Ayşe Yılmaz" });
    click("Hesabı sil");
    await screen.findByText(/Bir kurumun tek sahibi/);
    type("Ne zaman silinsin?", "now");
    expect(screen.getByText(/Hesap hemen silinir/)).toBeTruthy();
    type("Gerekçe", "deneme hesabı");
    type(/ayse@example\.test/, "ayse@example.test");
    fireEvent.click(confirmButton("Hesabı sil"));
    await screen.findByText("Hesap silindi.");
    expect(sent("pending.schedule_delete")).toHaveLength(0);
    expect(sent("pending.delete_now")[0].input).toMatchObject({ userId: USER, confirmEmail: "ayse@example.test", channel: "email" });
  });

  it("keeps deletion off while something blocks it", async () => {
    replies["pending.delete_preview"] = { ...preview, blockers: ["USER_IS_ADMIN"] };
    open(`/kullanicilar/${USER}`);
    await screen.findByRole("heading", { name: "Ayşe Yılmaz" });
    click("Hesabı sil");
    await screen.findByText(/Bu hesap şu nedenle silinemez/);
    type("Gerekçe", "x");
    type(/ayse@example\.test/, "ayse@example.test");
    expect(confirmButton("Hesabı sil").disabled).toBe(true);
  });
});

describe("waiting actions and subscriptions", () => {
  it("cancels a waiting action with one click", async () => {
    replies["pending.list"] = { rows: [pendingRow] };
    open("/bekleyen");
    await screen.findByText("Henüz gönderilmedi");
    click("İptal et");
    await screen.findByText("İşlem iptal edildi.");
    expect(sent("pending.cancel")[0].input).toEqual({ id: "p1" });
  });

  it("confirms a new address with the code its holder read out", async () => {
    replies["pending.list"] = { rows: [{ ...pendingRow, kind: "email_change", isAwaitingCode: true }] };
    open("/bekleyen");
    await screen.findByText("Henüz gönderilmedi");
    type("Yeni adresten gelen kod", " ABCD2345EFGH ");
    click("Kodu doğrula");
    await screen.findByText("Yeni adres doğrulandı.");
    expect(sent("pending.confirm_email")[0].input).toEqual({ id: "p1", code: "ABCD2345EFGH" });
  });

  it("shows the empty state", async () => {
    open("/bekleyen");
    await screen.findByText("Bekleyen ya da geçmiş işlem yok.");
  });

  it("filters subscriptions and labels totals as estimates", async () => {
    open("/abonelikler");
    await screen.findByText("Toplam 1 hesap");
    await screen.findByText("Tahmini brüt (USD)");
    expect(screen.getByText(/mağaza payı bilinmiyor/)).toBeTruthy();
    type("Mağaza", "app_store");
    await waitFor(() => expect(sent("subscriptions.list").at(-1)?.input).toMatchObject({ store: "app_store", offset: 0 }));
  });
});
