import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adminI18n } from "../i18n";
import { Pages } from "../Pages";
import { conversion } from "../routes/growth/model";
import { isUrgent } from "../routes/privacy/model";
import { isVersion } from "../routes/versions/model";
import type { AdminCall, AdminRequest } from "../services/call";

const USER = "11111111-1111-4111-8111-111111111111";
const flags = {
  switches: [
    { key: "nudges", secret: "all", isBlocked: false, isActive: true, updatedAt: null },
    { key: "contact_match", secret: "true", isBlocked: true, isActive: false, updatedAt: "2027-01-01T10:00:00Z" },
    { key: "org_demo_entry", secret: null, isBlocked: false, isActive: false, updatedAt: null },
  ],
  facility: { isEnabled: false, carerStepEnforced: false, carerPermitEnforced: false, facilityModeOrgs: 0, carerStepOrgs: 2 },
};
const privacy = {
  requests: [
    {
      id: "22222222-2222-4222-8222-222222222222", kind: "deletion", channel: "email", requesterEmail: "kisi@example.test",
      userId: USER, receivedOn: "2026-12-07", dueOn: "2027-01-06", daysLeft: 3, status: "open", note: null, closedAt: null,
      deletion: { status: "scheduled", executeAfter: "2027-01-04T10:00:00Z" },
    },
  ],
};
const growth = {
  metricsSince: "2026-12-28", ledgerSince: null,
  months: [
    { month: "2027-01-01", signups: 12, trialsStarted: 4, trialsConverted: 1, referrals: 0, cancellations: null },
    { month: "2026-12-01", signups: null, trialsStarted: null, trialsConverted: null, referrals: null, cancellations: null },
  ],
};
const versions = {
  platforms: [{ platform: "ios", minVersion: null, isReporting: false, updatedAt: "2027-01-01T10:00:00Z" }],
  reported: [{ platform: "ios", version: "1.0.0", accounts: 7, lastSeenAt: "2027-01-01T10:00:00Z" }],
};

const replies: Record<string, unknown> = {
  "flags.get": flags,
  "privacy.list": privacy,
  "privacy.summary": { open: 3, dueSoon: 1, overdue: 1 },
  "growth.get": growth,
  "versions.get": versions,
  "overview.get": {
    newLeads: 0, endingContracts: 0, unpaidInvoices: 0, unpaidTotals: [], orgs: { open: 0, trial: 0, people: 0 },
    users: { total: 0, recent: 0 }, members: { plus: 0, pro: 0, trial: 0 },
    billing: { month: "2027-02-01", estimated: true, rows: [] }, ending: [], leads: [],
  },
};
const call = vi.fn(async (request: AdminRequest) => replies[request.action] ?? {});

function open(path: string, send: typeof call = call) {
  window.history.replaceState(null, "", path);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <I18nextProvider i18n={adminI18n}>
      <QueryClientProvider client={client}>
        <Pages call={send as unknown as AdminCall} email="a@example.test" onSignOut={vi.fn()} />
      </QueryClientProvider>
    </I18nextProvider>,
  );
}
const type = (label: RegExp | string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const sent = (action: string) => call.mock.calls.map(([request]) => request).filter((request) => request.action === action);

beforeEach(() => {
  call.mockClear();
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
});
afterEach(cleanup);

describe("rules", () => {
  it("marks a request within a week or past due", () => {
    expect(isUrgent({ daysLeft: 7, closedAt: null })).toBe(true);
    expect(isUrgent({ daysLeft: -2, closedAt: null })).toBe(true);
    expect(isUrgent({ daysLeft: 8, closedAt: null })).toBe(false);
    expect(isUrgent({ daysLeft: 1, closedAt: "2027-01-01" })).toBe(false);
  });
  it("gives no rate without trials and reads versions strictly", () => {
    expect(conversion(null, null)).toBeNull();
    expect(conversion(0, 0)).toBeNull();
    expect(conversion(4, 1)).toBe(25);
    expect(isVersion("1.2.0")).toBe(true);
    expect(isVersion("1.2.0-beta")).toBe(false);
  });
});

describe.each([
  ["/anahtarlar", "flags.get", "Anahtarlar"],
  ["/basvurular-kvkk", "privacy.list", "KVKK başvuruları"],
  ["/buyume", "growth.get", "Büyüme"],
  ["/surumler", "versions.get", "Sürümler"],
])("%s states", (path, action, title) => {
  it("shows loading, then the error with a retry", async () => {
    const failing = vi.fn(async (request: AdminRequest) => {
      if (request.action === action) throw new Error("x");
      return {};
    });
    open(path, failing);
    expect(screen.getByRole("status").textContent).toBe("Yükleniyor");
    await screen.findByRole("button", { name: "Yeniden dene" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(title);
    expect(document.title).toContain(title);
  });
});

describe("switches", () => {
  it("shows what is in effect and blocks with a reason", async () => {
    open("/anahtarlar");
    const row = (await screen.findByRole("rowheader", { name: /Yaşam döngüsü/ })).closest("tr") as HTMLElement;
    expect(within(row).getByText("Açık")).toBeTruthy();
    fireEvent.click(within(row).getByRole("button", { name: "Panelden kapat" }));
    type(/Gerekçe/, "acil");
    fireEvent.click(within(screen.getByRole("dialog", { hidden: true })).getByRole("button", { name: "Panelden kapat", hidden: true }));
    await waitFor(() => expect(sent("flags.set")).toEqual([{ action: "flags.set", input: { key: "nudges", isEnabled: false }, reason: "acil" }]));
  });

  it("opens the facility module only after the word is typed", async () => {
    open("/anahtarlar");
    fireEvent.click(await screen.findByRole("button", { name: "Tesis modülünü aç" }));
    type(/Gerekçe/, "bakım evi");
    const confirm = screen.getByRole("button", { name: "Aç" });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    type(/yazın/, "AÇ");
    fireEvent.click(confirm);
    await waitFor(() => expect(sent("flags.set_facility")[0]).toEqual({ action: "flags.set_facility", input: { isEnabled: true, confirm: "AÇ" }, reason: "bakım evi" }));
  });
});

describe("privacy requests", () => {
  it("warns about the date and links the account and its deletion", async () => {
    open("/basvurular-kvkk");
    const row = (await screen.findByRole("rowheader", { name: /kisi@example.test/ })).closest("tr") as HTMLElement;
    expect(within(row).getByText("3 gün kaldı")).toBeTruthy();
    expect(within(row).getByRole("link").getAttribute("href")).toBe(`/kullanicilar/${USER}`);
    expect(within(row).getByText(/Silme: Bekliyor/)).toBeTruthy();
  });

  it("records a new request", async () => {
    open("/basvurular-kvkk");
    fireEvent.click(await screen.findByRole("button", { name: "Yeni başvuru" }));
    type("Başvuranın e-postası", "x@example.test");
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(sent("privacy.create")[0]?.input).toMatchObject({ kind: "access", channel: "email", requesterEmail: "x@example.test", note: null }));
  });

  it("changes a status", async () => {
    open("/basvurular-kvkk");
    fireEvent.click(await screen.findByRole("button", { name: /Güncelle/ }));
    type("Durum", "answered");
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(sent("privacy.update")[0]?.input).toEqual({ id: privacy.requests[0]?.id, status: "answered", note: null }));
  });

  it("says when there is none, and is named on the overview when a date is near", async () => {
    open("/basvurular-kvkk", vi.fn(async () => ({ requests: [] })));
    await screen.findByText("Kayıtlı başvuru yok.");
    cleanup();
    open("/");
    const card = (await screen.findByText("Süresi dolan KVKK başvurusu")).closest("a") as HTMLElement;
    expect(card.textContent).toContain("2");
    expect(card.getAttribute("href")).toBe("/basvurular-kvkk");
  });
});

describe("growth", () => {
  it("shows totals, a rate and a dash where there is no source", async () => {
    open("/buyume");
    const rows = await screen.findAllByRole("row");
    expect(rows[1]?.textContent).toContain("12");
    expect(rows[1]?.textContent).toContain("%25");
    expect(rows[2]?.textContent).toContain("—");
    expect(screen.getByText(/Ödeme defteri henüz boş/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "12 ay" }));
    await waitFor(() => expect(sent("growth.get").at(-1)?.input).toEqual({ months: 12 }));
  });
});

describe("versions", () => {
  it("lists reported versions and sets a minimum typed twice", async () => {
    open("/surumler");
    await screen.findByText("1.0.0");
    fireEvent.click(screen.getByRole("button", { name: "iOS ayarını değiştir" }));
    type("En düşük sürüm", "1.1.0");
    type(/Gerekçe/, "hata");
    const save = screen.getByRole("button", { name: "Uygula" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    type(/yazın/, "1.1.0");
    fireEvent.click(save);
    await waitFor(() => expect(sent("versions.set")[0]).toEqual({
      action: "versions.set", input: { platform: "ios", minVersion: "1.1.0", isReporting: false, confirm: "1.1.0" }, reason: "hata",
    }));
  });
});
