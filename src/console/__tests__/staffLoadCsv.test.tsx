import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captureDownloads } from "./downloads";
import { createFake } from "./fakeSupabase";
import { memberRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");
const SQL = Object.values(import.meta.glob<string>(["../../../../premuri/supabase/migrations/20270120000010_*.sql"], { query: "?raw", import: "default", eager: true })).join("\n");

const SETTINGS = { weekly_hours_high: 45, weekly_hours_over: 60, patients_high: 8, patients_over: 12, night_ratio_high: 0.4, min_rest_hours: 11, night_from: "22:00", night_to: "06:00" };
const row = (id: string, name: string, over: Record<string, unknown> = {}) => ({
  member_id: `m-${id}`, full_name: name, role: "caregiver", assigned_groups: 4, shift_minutes: 2280, night_minutes: 480, weekend_minutes: 0, peak_week_minutes: 2280,
  visits_completed: 12, visits_missed: 0, visits_auto_closed: 1, dose_records: 52, open_alerts: 0, longest_streak_days: 5, shortest_rest_hours: 16,
  level: "normal", level_reasons: [], is_unavailable: false, absence: null, team_ids: [], ...over,
});
const ROWS = [
  row("burak", "Burak Tuna", { level: "high", level_reasons: ["weekly_hours", "night_ratio"], shift_minutes: 2880, night_minutes: 1320, assigned_groups: 6, visits_missed: 2, open_alerts: 3 }),
  row("gulay", "Gülay Öztürk; Kıdemli", { level: "over", level_reasons: ["rest"], assigned_groups: 13, shift_minutes: 3720, shortest_rest_hours: 8 }),
  row("hakan", "Hakan Çelik", { is_unavailable: true, absence: { id: "a1", starts_on: "2026-12-24", ends_on: "2026-12-28" } }),
  row("selin", "Selin Akın", { shortest_rest_hours: null }),
];
const HEADER = "Personel;Düzey;Hasta;Vardiya;Gece;Hafta sonu;Ziyaret;Doz;Açık uyarı;Dinlenme";

beforeEach(() => {
  fake = createFake();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-25T09:00:00Z"));
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.tables.org_members = ["burak", "gulay", "hakan", "selin"].map((id) => memberRow(id, "caregiver"));
  fake.state.rpcs.org_staff_directory = () => [];
  fake.state.rpcs.console_staff_load = () => ({ from: "2026-12-19", to: "2026-12-25", timezone: "Europe/Istanbul", today: "2026-12-25", has_shifts: true, settings: SETTINGS, rows: ROWS, is_truncated: false });
});
afterEach(() => {
  cleanup();
  clearFlash();
  vi.useRealTimers();
});

describe("staff load CSV", () => {
  it("writes the audit row first, then the rows of the table as shown with the columns of the table", async () => {
    const downloads = captureDownloads();
    fake.state.rpcs.org_log_export = () => null;
    await renderConsole("/console/staff/load");
    await screen.findByRole("rowheader", { name: "Burak Tuna" });
    fireEvent.click(screen.getByRole("button", { name: "Yalnız eşik üstü" }));
    await waitFor(() => expect(screen.getAllByRole("rowheader")).toHaveLength(2));
    click("CSV indir");
    click("İndir");
    await waitFor(() => expect(downloads.files).toHaveLength(1));
    expect(fake.callsOf("org_log_export")).toEqual([{ p_org_id: "o1", p_kind: "staff_load", p_count: 2 }]);
    if (SQL !== "") expect(SQL).toContain("'staff_load'");
    expect(downloads.files[0]?.name).toBe("premuri-personel-yükü-2026-12-19-2026-12-25.csv");
    const text = await downloads.read();
    expect(text.startsWith(`\uFEFF${HEADER}\r\n`)).toBe(true);
    const lines = text.trim().split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe("Burak Tuna;\"Yüksek (haftalık vardiya, gece payı)\";6;48 sa;22 sa;0 sa;12 tamam · 2 kaçan;52;3;16 sa");
    expect(lines[2]).toBe("\"Gülay Öztürk; Kıdemli\";Aşırı (dinlenme süresi);13;62 sa;8 sa;0 sa;12 tamam · 0 kaçan;52;0;8 sa");
    /* Workload, never a rating of a person. */
    expect(lines.join("\n")).not.toMatch(/sıralama|puan|performans|en iyi|en kötü/i);
    /* The file is made from what is on the screen: the audited load read is not repeated. */
    expect(fake.callsOf("console_staff_load")).toHaveLength(1);
  });

  it("downloads nothing when the audit row cannot be written", async () => {
    const downloads = captureDownloads();
    await renderConsole("/console/staff/load", "manager");
    await screen.findByRole("rowheader", { name: "Burak Tuna" });
    click("CSV indir");
    click("İndir");
    expect(await screen.findByText(/denetim kaydına yazılamadığı için dosya oluşturulmadı/)).toBeTruthy();
    expect(downloads.files).toEqual([]);
    expect(fake.callsOf("org_log_export")).toEqual([{ p_org_id: "o1", p_kind: "staff_load", p_count: 4 }]);
  });
});
