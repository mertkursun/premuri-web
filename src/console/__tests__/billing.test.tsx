import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatMoney } from "../lib/money";
import { createFake, DbError } from "./fakeSupabase";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");

const month = (name: string, over: Record<string, unknown> = {}) => ({ org_id: "o1", month: name, patient_months: 49, currency: "TRY", patient_unit: "12.50", total: "612.50", vat_rate: "20.00", vat_amount: "122.50", gross_total: "735.00", ...over });
const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T08:00:00Z") });
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.tables.org_usage_monthly = [month("2026-11-01"), month("2026-10-01", { currency: "EUR", gross_total: 700 })];
  fake.state.tables.org_contracts = [{ org_id: "o1", plan_code: "kurumsal", starts_on: "2026-01-01", ends_on: "2026-12-31" }];
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("usage summary", () => {
  it("formats amounts in the contract's currency", () => {
    expect(plain(formatMoney(1234.5, "TRY", "tr"))).toBe("₺1.234,50");
    expect(plain(formatMoney(1234, "JPY", "en"))).toBe("¥1,234");
    expect(plain(formatMoney(5, "??", "en"))).toBe("5.00 ??");
  });

  it("is closed to managers and reads nothing", async () => {
    await renderConsole("/console/billing", "manager");
    expect(await screen.findByText("Bu sayfa yalnız kurum sahibi içindir.")).toBeTruthy();
    expect(fake.state.reads).not.toContain("org_usage_monthly");
  });

  it("shows the server's estimate for this month and the closed months with their own currency", async () => {
    /* A total that is not count × unit proves that the page shows the server's number. */
    fake.state.rpcs.org_usage_estimate = () => [month("2026-12-01", { patient_months: 10, patient_unit: "500.00", total: "5000.00", vat_amount: "1000.00", gross_total: "9999.00" })];
    await renderConsole("/console/billing");
    expect(await screen.findByText("Aralık 2026 · tahmini (şu ana kadar)")).toBeTruthy();
    expect(await screen.findByText(/₺9\.999,00/)).toBeTruthy();
    expect(screen.getByText("10 × ₺500,00")).toBeTruthy();
    expect(screen.getByText("KDV (%20)").parentElement?.textContent).toContain("₺1.000,00");
    expect(fake.callsOf("org_usage_estimate")).toEqual([{ p_org_id: "o1" }]);
    expect(await screen.findByRole("rowheader", { name: "Kasım 2026" })).toBeTruthy();
    expect(screen.getByText(/€700,00/)).toBeTruthy();
    expect(screen.getByText("Sözleşme: kurumsal · 1 Oca 2026 – 31 Ara 2026")).toBeTruthy();
  });

  it("says the estimate is not available and invents no amount", async () => {
    fake.state.rpcs.org_usage_estimate = () => {
      throw new DbError("permission denied for function org_price_plan", "42501");
    };
    await renderConsole("/console/billing");
    expect(await screen.findByText(/Bu ayın tahmini şu an okunamıyor/)).toBeTruthy();
    expect(await screen.findByRole("rowheader", { name: "Kasım 2026" })).toBeTruthy();
  });

  it("explains an empty list and a month without a contract", async () => {
    fake.state.tables.org_usage_monthly = [];
    fake.state.rpcs.org_usage_estimate = () => [];
    await renderConsole("/console/billing");
    expect(await screen.findByText("İlk kullanım özeti ayın 1'inde oluşur.")).toBeTruthy();
    expect(await screen.findByText("Bu ay için geçerli bir sözleşme yok.")).toBeTruthy();
  });
});
