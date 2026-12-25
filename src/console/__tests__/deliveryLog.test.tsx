/** Gap plan G23 (P11), QA finding B1: "Tüm gönderimler" on the audit page, read from `org_alert_deliveries`. */
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake } from "./fakeSupabase";
import { memberRow, minutesAgo } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
const { DELIVERY_PAGE, fetchOrgDeliveriesPage } = await import("../services/notifications");

const sent = (id: string, over: Record<string, unknown> = {}) => ({ id, org_id: "o1", kind: "sos", alert_id: "a1", dedupe_key: "a1", alert_count: 1, step: 1, user_id: "u-deniz", channel: "email", status: "sent", sent_at: minutesAgo(5), ...over });

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.rpcs.console_my_deliveries = () => ({ unread: 0, rows: [] });
  fake.state.rpcs.verify_org_access_log = () => ({ ok: true, checked: 1, first_bad_id: null });
  fake.state.tables.org_members = [memberRow("deniz", "manager"), memberRow("me", "owner")];
  fake.state.tables.member_profiles = [{ id: "u-deniz", full_name: "Deniz Kaya" }, { id: "u-me", full_name: "Ayşe Er" }];
  fake.state.tables.org_alert_deliveries = [
    sent("d1"),
    sent("d2", { kind: "dose_late", alert_count: 2, step: 2, status: "skipped_quiet" }),
    sent("d3", { kind: "stock_low", alert_id: null, status: "failed" }),
    sent("d4", { org_id: "o2", kind: "visit_missed" }),
  ];
});
afterEach(cleanup);

const open = async (role: "owner" | "manager" = "owner") => {
  await renderConsole("/console/audit?view=deliveries", role);
  return screen.findByRole("region", { name: "Tüm gönderimler" });
};
const bodyRows = (panel: HTMLElement) => within(panel).getAllByRole("row").slice(1);

describe("all deliveries", () => {
  it("lists what the organization sent: kind, nameless summary, recipient, step, channel and result", async () => {
    const panel = await open();
    await within(panel).findByText("1 açık SOS uyarısı");
    const [first, second, third] = bodyRows(panel).map((row) => row.textContent ?? "");
    expect(bodyRows(panel)).toHaveLength(3);
    expect(first).toContain("Açık SOS");
    expect(first).toContain("Deniz Kaya");
    expect(first).toContain("1. basamak · e-posta");
    expect(first).toContain("Gönderildi");
    expect(second).toContain("2 geciken doz");
    expect(second).toContain("Sessiz saatte atlandı");
    expect(third).toContain("Günlük stok özeti");
    expect(third).toContain("E-posta gönderilemedi");
    expect(within(panel).getByRole("status").textContent).toBe("3 gönderim gösteriliyor");
  });

  it("is open to a manager too and is the pressed view of the audit page", async () => {
    await open("manager");
    expect(screen.getByRole("button", { name: "Tüm gönderimler" }).getAttribute("aria-pressed")).toBe("true");
    expect(fake.state.reads).not.toContain("org_access_log");
  });

  it("is reached from the access log and leaves it again", async () => {
    await renderConsole("/console/audit", "owner");
    fireEvent.click(await screen.findByRole("button", { name: "Tüm gönderimler" }));
    await screen.findByRole("region", { name: "Tüm gönderimler" });
    fireEvent.click(screen.getByRole("button", { name: "Erişim kayıtları" }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "Tüm gönderimler" })).toBeNull());
  });

  it("is closed to coordinators and reads nothing", async () => {
    await renderConsole("/console/audit?view=deliveries", "coordinator");
    await waitFor(() => expect(screen.queryByRole("region", { name: "Tüm gönderimler" })).toBeNull());
    expect(fake.state.reads).not.toContain("org_alert_deliveries");
  });

  it("says so when nothing was sent yet", async () => {
    fake.state.tables.org_alert_deliveries = [];
    const panel = await open();
    expect(await within(panel).findByText("Henüz gönderim yok")).toBeTruthy();
    expect(within(panel).queryByRole("table")).toBeNull();
  });

  it("shows the failed read with a way to try again", async () => {
    fake.state.failing.add("org_alert_deliveries");
    const panel = await open();
    const retry = await within(panel).findByRole("button", { name: /dene/i });
    expect(within(panel).queryByRole("table")).toBeNull();
    fake.state.failing.delete("org_alert_deliveries");
    fireEvent.click(retry);
    expect(await within(panel).findByText("1 açık SOS uyarısı")).toBeTruthy();
  });

  it("reads 50 rows a page and the older ones on request", async () => {
    fake.state.tables.org_alert_deliveries = Array.from({ length: DELIVERY_PAGE + 5 }, (_, index) => sent(`d${index}`));
    const panel = await open();
    await waitFor(() => expect(bodyRows(panel)).toHaveLength(DELIVERY_PAGE));
    fireEvent.click(within(panel).getByRole("button", { name: "Daha eski gönderimler" }));
    await waitFor(() => expect(bodyRows(panel)).toHaveLength(DELIVERY_PAGE + 5));
    expect(within(panel).queryByRole("button", { name: "Daha eski gönderimler" })).toBeNull();
  });
});

describe("fetchOrgDeliveriesPage", () => {
  it("names the next page only after a full one", async () => {
    fake.state.tables.org_alert_deliveries = Array.from({ length: DELIVERY_PAGE }, (_, index) => sent(`d${index}`));
    const first = await fetchOrgDeliveriesPage("o1", 0);
    expect(first.ok && first.data.nextFrom).toBe(DELIVERY_PAGE);
    const second = await fetchOrgDeliveriesPage("o1", DELIVERY_PAGE);
    expect(second.ok && second.data).toEqual({ rows: [], nextFrom: null });
  });

  it("refuses a row with a kind or a recipient it does not know", async () => {
    fake.state.tables.org_alert_deliveries = [sent("d1", { kind: "brand_new" })];
    expect((await fetchOrgDeliveriesPage("o1", 0)).ok).toBe(false);
    fake.state.tables.org_alert_deliveries = [sent("d1", { user_id: null })];
    expect((await fetchOrgDeliveriesPage("o1", 0)).ok).toBe(false);
  });
});
