import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adminI18n } from "../i18n";
import { Pages } from "../Pages";
import { estimate, isOverThreshold, parseUnitPrice } from "../routes/costs/model";
import { deliveryRate, problemCount } from "../routes/system/model";
import type { AdminCall, AdminRequest } from "../services/call";

const USER = "11111111-1111-4111-8111-111111111111";
const ORG = "22222222-2222-4222-8222-222222222222";
const job = (name: string, state: string) => ({ name, state, schedule: "*/5 * * * *", lastStartedAt: null, lastSuccessAt: null, failures24h: 0 });
const health = {
  takenAt: "2027-01-01T10:00:00Z", isStale: false, jobs: [job("run-org-checks", "late"), job("admin-worker", "ok")],
  http: { total: 10, failed: 2 }, push: { sos: { accepted: 9, failed: 1, skipped: 4 }, nudges: {} },
  flags: { CAMPAIGNS_ENABLED: "true", CONTACT_MATCH_ENABLED: null },
};
const report = {
  month: "2027-01-01", coveredDays: 3, detailComplete: true,
  totals: { sms: 20, call: 4, ai_request: 100, email: null },
  days: [{ day: "2027-01-02", sms: 5, calls: 1 }],
  prices: [{ item: "sms", unitPrice: 1.5, currency: "TRY", monthlyThreshold: 10 }],
  orgs: [{ orgId: ORG, name: "Deneme Bakım Evi", sms: 2, call: 0, ai_request: 8 }],
  accounts: [{ userId: USER, sms: 1, call: 1, ai_request: 7 }],
};

const replies: Record<string, unknown> = { "system.get": health, "costs.get": report, "overview.get": {
    newLeads: 0, endingContracts: 0, unpaidInvoices: 0, unpaidTotals: [], orgs: { open: 0, trial: 0, people: 0 },
    users: { total: 0, recent: 0 }, members: { plus: 0, pro: 0, trial: 0 },
    billing: { month: "2027-02-01", estimated: true, rows: [] }, ending: [], leads: [],
  } };
const call = vi.fn(async (request: AdminRequest) => replies[request.action] ?? {});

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

describe("sums", () => {
  it("estimates per currency and keeps unpriced items out, not as zero", () => {
    const result = estimate({ sms: 4, call: 2, ai_request: 0, email: null }, [{ item: "sms", unitPrice: 0.5, currency: "USD", monthlyThreshold: null }]);
    expect(result).toEqual({ sums: [{ currency: "USD", amount: 2 }], missing: ["call"] });
  });
  it("flags only a passed threshold and reads fine prices", () => {
    expect(isOverThreshold(11, report.prices[0] as never)).toBe(true);
    expect(isOverThreshold(10, report.prices[0] as never)).toBe(false);
    expect(parseUnitPrice("0,000125")).toBe(0.000125);
    expect(parseUnitPrice("-1")).toBeNull();
  });
  it("counts problems and leaves skipped pushes out of the rate", () => {
    expect(problemCount({ isStale: true, jobs: health.jobs as never })).toBe(2);
    expect(deliveryRate(health.push.sos)).toBe(0.9);
    expect(deliveryRate({ skipped: 3 })).toBeNull();
  });
});

describe("system screen (AP32)", () => {
  it("marks a late job and states what push and success mean", async () => {
    open("/sistem");
    expect(await screen.findByText("Gecikmiş")).toBeTruthy();
    expect(screen.getByText(/yalnız SOS ve pazarlama/)).toBeTruthy();
    expect(screen.getByText(/yalnız SQL komutunun/)).toBeTruthy();
    expect(screen.getByText("%90")).toBeTruthy();
    expect(screen.getByText("Tanımlı değil")).toBeTruthy();
  });
  it("warns on the overview", async () => {
    open("/");
    const card = await screen.findByRole("link", { name: /Sistem uyarısı/ });
    expect(card.textContent).toContain("1");
  });
});

describe("cost screen (AP33)", () => {
  it("shows estimates as estimates, missing prices as such, and ids for accounts", async () => {
    open("/maliyet");
    expect(await screen.findByText("Eşik aşıldı")).toBeTruthy();
    expect(screen.getByText(/tutarlar tahmindir/)).toBeTruthy();
    expect(screen.getAllByText("Fiyat yok").length).toBeGreaterThan(2);
    expect(screen.getByText("Sayım yok")).toBeTruthy();
    expect(screen.getByRole("link", { name: "11111111" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Deneme Bakım Evi" })).toBeTruthy();
  });

  it("saves a typed unit price", async () => {
    open("/maliyet");
    fireEvent.click(await screen.findByRole("button", { name: "Arama fiyatını düzenle" }));
    const dialog = within(screen.getByRole("dialog", { hidden: true }));
    fireEvent.change(dialog.getByLabelText("Birim fiyat"), { target: { value: "0,85" } });
    fireEvent.click(dialog.getByRole("button", { name: "Kaydet", hidden: true }));
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith({ action: "costs.set_price", input: { item: "call", unitPrice: 0.85, currency: "TRY", monthlyThreshold: null } }),
    );
  });
});
