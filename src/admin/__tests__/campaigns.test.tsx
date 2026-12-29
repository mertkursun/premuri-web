import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adminI18n } from "../i18n";
import { Pages } from "../Pages";
import { AdminApiError, type AdminCall, type AdminRequest } from "../services/call";

const ID = "22222222-2222-4222-8222-222222222222";
const campaign = {
  id: ID, name: "Yeni özellik", status: "draft", slot: "morning", target: "none", plans: [], platforms: [],
  texts: { tr: { title: "Merhaba", body: "Yenilik var" }, en: { title: "Hi", body: "News" } },
  minAccountDays: 0, maxAccountDays: null, windowHours: 72, revision: 2, testedAt: "2027-02-01T10:00:00Z",
  audience: null, counts: { sent: 0, failed: 0, noToken: 0, unknown: 0 },
  createdAt: "2027-02-01T09:00:00Z", approvedAt: null, expiresAt: null, finishedAt: null,
};
const preview = { eligible: 12, accounts: 40, noConsent: 25, byLanguage: { tr: 10, en: 2 }, excluded: { patient: 3 } };
const sending = { isEnabled: true, mode: "all" };

let replies: Record<string, unknown> = {};
const call = vi.fn(async (request: AdminRequest) => {
  const reply = replies[request.action] ?? {};
  if (reply instanceof Error) throw reply;
  return reply;
});
const sent = (action: string) => call.mock.calls.map(([request]) => request).filter((request) => request.action === action);
const list = (over: object = {}, server = sending) => ({ rows: [{ ...campaign, ...over }], sending: server });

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
const button = (name: string) => screen.getByRole("button", { name, hidden: true }) as HTMLButtonElement;
const inDialog = (name: string) =>
  within(screen.getByRole("dialog", { hidden: true })).getByRole("button", { name, hidden: true }) as HTMLButtonElement;

beforeEach(() => {
  call.mockClear();
  replies = {
    "campaigns.list": list(),
    "campaigns.preview": preview,
    "campaigns.recipients": { rows: [] },
    "campaigns.save": { ...campaign },
    "campaigns.test": { sent: 1, skipped: [] },
  };
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
});
afterEach(cleanup);

describe("campaign list", () => {
  it("shows campaigns, an empty recipient list and why nothing would be sent", async () => {
    replies["campaigns.list"] = list({}, { isEnabled: false, mode: "off" });
    open("/kampanyalar");
    expect(await screen.findByText("Yeni özellik")).toBeTruthy();
    expect(screen.getByText(/Gönderim sunucuda kapalı/)).toBeTruthy();
    expect(await screen.findByText("Deneme alıcısı yok")).toBeTruthy();
  });

  it("adds a test recipient by e-mail", async () => {
    open("/kampanyalar");
    type("Hesabın e-posta adresi", " ayse@example.test ");
    fireEvent.click(button("Alıcı ekle"));
    await waitFor(() => expect(sent("campaigns.recipient_add")[0]?.input).toEqual({ email: "ayse@example.test" }));
  });

  it("offers a retry when the list cannot be read", async () => {
    replies["campaigns.list"] = new AdminApiError("NETWORK");
    open("/kampanyalar");
    expect((await screen.findAllByRole("button", { name: "Yeniden dene" })).length).toBeGreaterThan(0);
  });
});

describe("a draft", () => {
  it("is saved only with a name and both required languages", async () => {
    open("/kampanyalar/yeni");
    await screen.findByLabelText("İç ad");
    expect(button("Taslağı kaydet").disabled).toBe(true);
    type("İç ad", "Deneme");
    type("Başlık (Türkçe)", "Merhaba");
    type("Metin (Türkçe)", "Yenilik var");
    type("Başlık (İngilizce)", "Hi");
    type("Metin (İngilizce)", "News");
    expect(screen.getByText("Premuri · Türkçe")).toBeTruthy();
    fireEvent.click(button("Taslağı kaydet"));
    await waitFor(() => expect(sent("campaigns.save")[0]?.input).toMatchObject({ id: null, maxAccountDays: null }));
  });

  it("shows the server's text refusal", async () => {
    replies["campaigns.save"] = new AdminApiError("TEXT_HAS_NUMBER");
    open(`/kampanyalar/${ID}`);
    await screen.findByLabelText("İç ad");
    type("İç ad", "Başka");
    fireEvent.click(button("Taslağı kaydet"));
    expect(await screen.findByText("Metinde rakam kullanılamaz.")).toBeTruthy();
  });

  it("shows counts and reasons, and approves only with the typed count and a reason", async () => {
    open(`/kampanyalar/${ID}`);
    expect(await screen.findByText("Hasta rolü")).toBeTruthy();
    await waitFor(() => expect(button("Onayla ve gönder").disabled).toBe(false));
    fireEvent.click(button("Onayla ve gönder"));
    type("Gerekçe", "duyuru");
    expect(inDialog("Onayla ve gönder").disabled).toBe(true);
    type(/12/, "12");
    fireEvent.click(inDialog("Onayla ve gönder"));
    await waitFor(() =>
      expect(sent("campaigns.approve")[0]).toMatchObject({ input: { id: ID, revision: 2, expectedAudience: 12 }, reason: "duyuru" }));
  });

  it("asks to save before a test or an approval", async () => {
    open(`/kampanyalar/${ID}`);
    await screen.findByText("Hasta rolü");
    type("Başlık (Türkçe)", "Selam");
    expect(button("Deneme gönder").disabled).toBe(true);
    expect(button("Onayla ve gönder").disabled).toBe(true);
  });

  it("can be approved without a test and still offers one", async () => {
    replies["campaigns.list"] = list({ testedAt: null });
    open(`/kampanyalar/${ID}`);
    await screen.findByText("Hasta rolü");
    await waitFor(() => expect(button("Onayla ve gönder").disabled).toBe(false));
    fireEvent.click(button("Deneme gönder"));
    await waitFor(() => expect(sent("campaigns.test")[0]?.input).toEqual({ id: ID }));
  });
});

describe("a sending campaign", () => {
  it("shows its counters and can be stopped", async () => {
    replies["campaigns.list"] = list({ status: "sending", counts: { sent: 5, failed: 1, noToken: 0, unknown: 0 } });
    open(`/kampanyalar/${ID}`);
    expect(await screen.findByText("Gönderiliyor")).toBeTruthy();
    expect(screen.queryByLabelText("İç ad")).toBeNull();
    fireEvent.click(button("Gönderimi durdur"));
    type("Gerekçe", "yanlış metin");
    fireEvent.click(inDialog("Gönderimi durdur"));
    await waitFor(() => expect(sent("campaigns.stop")[0]).toMatchObject({ input: { id: ID }, reason: "yanlış metin" }));
  });
});
