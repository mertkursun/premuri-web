import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake } from "./fakeSupabase";
import { alertRow, memberRow, minutesAgo } from "./rows";

/* The shared screens after the care home kinds joined the shared lists: nothing new for a home care organisation. */
let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
const { parseAlert } = await import("../services/alerts");
const { byPriority } = await import("../lib/alertsModel");
const { alertChipKey, alertNameKey } = await import("../lib/overviewModel");
const { dutyRows, rowMarks } = await import("../lib/facility/duty");
const { fewestOnShift, summarizeDays } = await import("../lib/facility/roster");
const { withOverride } = await import("../lib/facility/profile");

const SOS = alertRow("1", "sos", "Hatice Yıldırım");
const DUTY = { ...alertRow("2", "duty_missed", "x", { occurred_at: minutesAgo(40) }), group_id: null, org_patients: null };
const entry = (id: number, action: string) => ({ id, org_id: "o1", actor_user_id: "u-me", actor_role: "owner", group_id: null, org_patient_id: null, action, detail: {}, occurred_at: minutesAgo(id), prev_hash: null, row_hash: `h${id}`, hash_version: 2 });

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.tables.org_members = [memberRow("deniz", "coordinator")];
  fake.state.tables.org_alerts = [SOS];
  fake.state.tables.organizations = [{ id: "o1", facility_mode_from: null }];
});
afterEach(cleanup);

describe("alert feed", () => {
  it("offers the five home care kinds and nothing else without a care home alert", async () => {
    await renderConsole("/console/alerts", "coordinator");
    await screen.findByRole("button", { name: /Açık SOS · Hatice/ });
    const chips = within(screen.getByRole("group", { name: "Uyarı türü" })).getAllByRole("button").map((chip) => chip.textContent);
    expect(chips).toEqual(["Tüm türler", "SOS", "İyiyim", "Ziyaret", "Doz", "Stok"]);
  });

  it("shows a care home alert with its own words, a neutral name and its own filter", async () => {
    fake.state.tables.org_alerts = [SOS, DUTY];
    await renderConsole("/console/alerts", "coordinator");
    expect(await screen.findByRole("button", { name: "Başlatılmayan vardiya · Birim uyarısı" })).toBeTruthy();
    expect(screen.getByText("Planlı vardiya başlatılmadı")).toBeTruthy();
    expect(within(screen.getByRole("group", { name: "Uyarı türü" })).getByRole("button", { name: "Başlatılmayan vardiya" })).toBeTruthy();
    expect([...document.querySelectorAll("[data-alert]")].map((node) => node.textContent)).toEqual(["Açık SOS · Hatice Yıldırım", "Başlatılmayan vardiya · Birim uyarısı"]);
  });

  it("keeps the order and the words of the home care kinds", () => {
    const of = (kind: string, at = 5) => parseAlert(alertRow(kind, kind, "A", { occurred_at: minutesAgo(at) }));
    const kinds = ["stock_low", "duty_missed", "dose_late", "round_late", "visit_missed", "checkin_missed", "sos", "care_plan_due"].flatMap((kind) => of(kind) ?? []);
    expect(kinds.sort(byPriority).map((alert) => alert.kind)).toEqual(["sos", "checkin_missed", "visit_missed", "round_late", "duty_missed", "dose_late", "stock_low", "care_plan_due"]);
    expect([alertChipKey("visit_missed"), alertNameKey("visit_missed")]).toEqual(["priority.visit", "overview.kpi.visit"]);
    expect([alertChipKey("duty_missed"), alertNameKey("duty_missed")]).toEqual(["alerts.kind.duty_missed", "alerts.kind.duty_missed"]);
    expect(parseAlert({ ...SOS, kind: "fire" })).toBeNull();
  });
});

describe("audit log", () => {
  beforeEach(() => {
    fake.state.tables.org_access_log = [entry(1, "unit_change"), entry(2, "view_group")];
  });
  const options = () => [...(screen.getByLabelText("İşlem") as HTMLSelectElement).options].map((option) => option.textContent);

  it("translates a care home action, and does not offer those actions to a home care organisation", async () => {
    await renderConsole("/console/audit");
    expect(await screen.findByText("Birim ya da oda bilgisini değiştirdi")).toBeTruthy();
    expect(options()).toContain("Kurum logosunu değiştirdi");
    expect(options()).not.toContain("Tesis oluşturdu");
  });

  it("offers them in facility mode", async () => {
    fake.state.tables.organizations = [{ id: "o1", facility_mode_from: "2026-12-01T00:00:00Z" }];
    fake.state.tables.org_facilities = [];
    await renderConsole("/console/audit");
    await screen.findByText("Birim ya da oda bilgisini değiştirdi", { selector: ".pc-audit-action" });
    await waitFor(() => expect(options()).toContain("Tesis oluşturdu"));
  });
});

describe("facility rules of the wired gaps", () => {
  const shift = (id: string, userId: string | null, startsAt: string, endsAt: string) => ({ id, unitId: "un-1", userId, nameOnRecord: null, templateId: null, startsAt, endsAt, isLead: false });
  const day = [shift("a", "u1", "2026-12-22T05:00:00Z", "2026-12-22T13:00:00Z"), shift("b", "u2", "2026-12-22T09:00:00Z", "2026-12-22T17:00:00Z")];

  it("finds the thinnest moment of a day and compares it with the limit", () => {
    expect(fewestOnShift(day, day)).toBe(1);
    expect(fewestOnShift([], day)).toBeNull();
    const together = [shift("a", "u1", "2026-12-22T05:00:00Z", "2026-12-22T13:00:00Z"), shift("b", "u2", "2026-12-22T05:00:00Z", "2026-12-22T13:00:00Z")];
    expect(fewestOnShift(together, together)).toBe(2);
    const summary = (present: number, limit: number | null) => summarizeDays(["2026-12-22"], day, present, () => null, "UTC", limit)[0];
    expect(summary(24, 10)?.overRatio).toEqual({ staff: 1, ratio: 24, limit: 10 });
    expect(summary(10, 10)?.overRatio).toBeNull();
    expect(summary(24, null)?.overRatio).toBeNull();
    expect(summary(24, 10)?.ratio).toBe(12);
  });

  it("opens and closes a module without touching the object it was given", () => {
    const stored = { assisted: { fluid: true as const } };
    expect(withOverride(stored, "assisted", "checkin", true)).toEqual({ assisted: { fluid: true, checkin: true } });
    expect(withOverride(stored, "assisted", "fluid", false)).toEqual({});
    expect(stored).toEqual({ assisted: { fluid: true } });
  });

  it("puts shifts nobody started among the sessions, newest first, and never twice", () => {
    const session = { id: "d1", unitId: "un-1", userId: "u1", nameOnRecord: "A", plannedStart: null, plannedEnd: null, startedAt: "2026-12-22T09:00:00Z", endedAt: null, isOffline: false, status: "open" as const };
    const missed = [{ shiftId: "s1", unitId: "un-1", userId: "u2", startsAt: "2026-12-22T10:00:00Z", endsAt: "2026-12-22T18:00:00Z" }, { shiftId: "s0", unitId: "un-1", userId: null, startsAt: "2026-12-22T06:00:00Z", endsAt: "2026-12-22T08:00:00Z" }];
    const rows = dutyRows([session], missed);
    expect(rows.map((row) => row.id)).toEqual(["missed-s1", "d1", "missed-s0"]);
    expect(rows.map(rowMarks)).toEqual([["not_started"], [], ["not_started"]]);
  });
});
