import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { memberRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click, type } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");
const { clearAbsence, fetchStaffLoad, parseStaffLoad, saveLoadSettings, setAbsence } = await import("../services/staffLoad");
const { ORG_ERROR_CODES } = await import("../services/errors");
const { absenceProblem, filterLoad, loadRange, readThresholds, sortLoad, toDraft, DEFAULT_THRESHOLDS } = await import("../lib/loadModel");

const SQL = Object.values(import.meta.glob<string>(["../../../../premuri/supabase/migrations/20270120000004_*.sql", "../../../../premuri/supabase/migrations/20270120000005_*.sql"], { query: "?raw", import: "default", eager: true })).join("\n");

const SETTINGS = { weekly_hours_high: 45, weekly_hours_over: 60, patients_high: 8, patients_over: 12, night_ratio_high: 0.4, min_rest_hours: 11, night_from: "22:00", night_to: "06:00" };
const row = (id: string, name: string, over: Record<string, unknown> = {}) => ({
  member_id: `m-${id}`, full_name: name, role: "caregiver", assigned_groups: 4, shift_minutes: 2280, night_minutes: 480, weekend_minutes: 0, peak_week_minutes: 2280,
  visits_completed: 12, visits_missed: 0, visits_auto_closed: 1, dose_records: 52, open_alerts: 0, longest_streak_days: 5, shortest_rest_hours: 16,
  level: "normal", level_reasons: [], is_unavailable: false, absence: null, team_ids: [], ...over,
});
const ROWS = [
  row("burak", "Burak Tuna", { level: "high", level_reasons: ["weekly_hours", "night_ratio"], shift_minutes: 2880, night_minutes: 1320, assigned_groups: 6, team_ids: ["t1"] }),
  row("elif", "Elif Şahin", { level: "low", assigned_groups: 2, shift_minutes: 720, night_minutes: 0, shortest_rest_hours: null }),
  row("gulay", "Gülay Öztürk", { level: "over", level_reasons: ["weekly_hours", "patients", "rest"], assigned_groups: 13, shift_minutes: 3720, shortest_rest_hours: 8 }),
  row("hakan", "Hakan Çelik", { is_unavailable: true, absence: { id: "a1", starts_on: "2026-12-24", ends_on: "2026-12-28" } }),
  row("selin", "Selin Akın"),
];
const answer = (over: Record<string, unknown> = {}) => ({ from: "2026-12-19", to: "2026-12-25", timezone: "Europe/Istanbul", today: "2026-12-25", has_shifts: true, settings: SETTINGS, rows: ROWS, is_truncated: false, ...over });
const names = () => screen.getAllByRole("rowheader").map((cell) => cell.textContent);
const rowOf = (name: string) => screen.getByRole("rowheader", { name }).closest("tr") as HTMLElement;

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.tables.org_members = [memberRow("burak", "caregiver")];
  fake.state.rpcs.org_staff_directory = () => [];
  fake.state.rpcs.console_staff_load = () => answer();
  fake.state.rpcs.org_save_load_settings = () => ({ status: "saved" });
  fake.state.rpcs.org_set_absence = () => ({ absence_id: "a2", status: "created" });
  fake.state.rpcs.org_clear_absence = () => ({ absence_id: "a1", status: "cleared" });
});
afterEach(() => {
  cleanup();
  clearFlash();
});

describe("staff load services", () => {
  it("calls the functions with the names and parameters of the migration", async () => {
    await fetchStaffLoad("o1", "2026-12-19", "2026-12-25");
    await saveLoadSettings("o1", { weeklyHoursHigh: 40, weeklyHoursOver: 55, patientsHigh: 6, patientsOver: 10, nightRatioHigh: 0.35, minRestHours: 12 });
    await setAbsence("m-selin", "2026-12-26", "2026-12-28");
    await clearAbsence("a1");
    expect(fake.callsOf("console_staff_load")).toEqual([{ p_org_id: "o1", p_from: "2026-12-19", p_to: "2026-12-25" }]);
    expect(fake.callsOf("org_save_load_settings")).toEqual([{ p_org_id: "o1", p_weekly_hours_high: 40, p_weekly_hours_over: 55, p_patients_high: 6, p_patients_over: 10, p_night_ratio_high: 0.35, p_min_rest_hours: 12 }]);
    expect(fake.callsOf("org_set_absence")).toEqual([{ p_member_id: "m-selin", p_starts_on: "2026-12-26", p_ends_on: "2026-12-28" }]);
    expect(fake.callsOf("org_clear_absence")).toEqual([{ p_absence_id: "a1" }]);
    for (const call of fake.state.calls) {
      const body = new RegExp(`function public\\.${call.name}\\s*\\(([^)]*)\\)`).exec(SQL)?.[1];
      if (SQL === "") continue;
      expect(body, call.name).toBeDefined();
      for (const param of Object.keys(call.args as object)) expect(body, `${call.name}.${param}`).toContain(param);
    }
  });

  it.skipIf(SQL === "")("has a text for every code the two migrations raise and reads every field they build", () => {
    const raised = [...new Set([...SQL.matchAll(/message = '([A-Z_]+)'/g)].map((match) => match[1] ?? ""))];
    expect(raised).toEqual(expect.arrayContaining(["ABSENCE_OVERLAP", "STEP_ORDER", "TARGET_NOT_AVAILABLE", "CHANNEL_NOT_AVAILABLE", "KIND_LOCKED"]));
    expect(raised.filter((code) => !(ORG_ERROR_CODES as readonly string[]).includes(code))).toEqual([]);
    for (const key of [...Object.keys(answer()), ...Object.keys(SETTINGS), ...Object.keys(row("x", "X"))]) expect(SQL, key).toContain(`'${key}'`);
  });

  it("turns the answer into camelCase, keeps what was not measured as null and refuses what it does not know", () => {
    const parsed = parseStaffLoad(answer({ has_shifts: false, rows: [row("elif", "Elif Şahin", { shift_minutes: null, night_minutes: null, weekend_minutes: null, peak_week_minutes: null, longest_streak_days: null, shortest_rest_hours: null, full_name: null }), ROWS[3]] }));
    expect(parsed).toMatchObject({ from: "2026-12-19", to: "2026-12-25", timeZone: "Europe/Istanbul", today: "2026-12-25", hasShifts: false, isTruncated: false });
    expect(parsed?.settings).toEqual({ weeklyHoursHigh: 45, weeklyHoursOver: 60, patientsHigh: 8, patientsOver: 12, nightRatioHigh: 0.4, minRestHours: 11, nightFrom: "22:00", nightTo: "06:00" });
    expect(parsed?.rows[0]).toEqual({
      memberId: "m-elif", fullName: null, role: "caregiver", assignedGroups: 4, shiftMinutes: null, nightMinutes: null, weekendMinutes: null, peakWeekMinutes: null, longestStreakDays: null, shortestRestHours: null,
      visitsCompleted: 12, visitsMissed: 0, visitsAutoClosed: 1, doseRecords: 52, openAlerts: 0, level: "normal", levelReasons: [], isUnavailable: false, absence: null, teamIds: [],
    });
    expect(parsed?.rows[1]).toMatchObject({ isUnavailable: true, absence: { id: "a1", startsOn: "2026-12-24", endsOn: "2026-12-28" } });
    expect(parseStaffLoad(answer({ settings: { ...SETTINGS, night_ratio_high: "0.40" } }))?.settings.nightRatioHigh).toBe(0.4);
    for (const bad of [
      answer({ rank: 1 }), answer({ rows: [row("x", "X", { score: 7 })] }), answer({ rows: [row("x", "X", { level: "best" })] }), answer({ rows: [row("x", "X", { level_reasons: ["mood"] })] }),
      answer({ rows: [row("x", "X", { assigned_groups: null })] }), answer({ rows: [row("x", "X", { shift_minutes: "many" })] }), answer({ rows: [row("x", "X", { absence: { id: "a", starts_on: "soon", ends_on: "2026-12-28" } })] }),
      answer({ settings: { ...SETTINGS, extra: 1 } }), answer({ today: "25.12.2026" }), answer({ rows: null }), null, [],
    ]) expect(parseStaffLoad(bad)).toBeNull();
  });
});

describe("staff load rules", () => {
  it("builds ranges of 7 and 30 days that end today", () => {
    expect(loadRange("week", "2026-12-25")).toEqual({ from: "2026-12-19", to: "2026-12-25" });
    expect(loadRange("month", "2026-12-25")).toEqual({ from: "2026-11-26", to: "2026-12-25" });
  });

  it("filters without changing the order and sorts only when asked", () => {
    const rows = parseStaffLoad(answer())?.rows ?? [];
    expect(filterLoad(rows, { teamId: null, isAboveOnly: true }).map((item) => item.memberId)).toEqual(["m-burak", "m-gulay"]);
    expect(filterLoad(rows, { teamId: "t1", isAboveOnly: false }).map((item) => item.memberId)).toEqual(["m-burak"]);
    expect(sortLoad(rows, null).map((item) => item.memberId)).toEqual(rows.map((item) => item.memberId));
    expect(sortLoad(rows, { id: "level", direction: "descending" })[0]?.memberId).toBe("m-gulay");
  });

  it("reads the six thresholds and says which one is wrong", () => {
    expect(readThresholds(toDraft(DEFAULT_THRESHOLDS))).toEqual({ ok: true, value: DEFAULT_THRESHOLDS });
    expect(readThresholds({ ...toDraft(DEFAULT_THRESHOLDS), weeklyHoursOver: "45", patientsHigh: "0", nightPercent: "4", minRestHours: "2.5" })).toEqual({ ok: false, problems: { weeklyHoursOver: "order", patientsHigh: "range", nightPercent: "range", minRestHours: "range" } });
  });

  it("checks the dates of an absence as the server does", () => {
    expect(absenceProblem("", "2026-12-26", "2026-12-25")).toBe("missing");
    expect(absenceProblem("2026-12-27", "2026-12-26", "2026-12-25")).toBe("order");
    expect(absenceProblem("2026-12-20", "2026-12-24", "2026-12-25")).toBe("past");
    expect(absenceProblem("2026-12-25", "2027-12-26", "2026-12-25")).toBe("tooLong");
    expect(absenceProblem("2028-12-26", "2028-12-27", "2026-12-25")).toBe("tooFar");
    expect(absenceProblem("2026-12-20", "2026-12-25", "2026-12-25")).toBeNull();
  });
});

describe("staff load screen", () => {
  it("is closed to coordinators: no menu item, no page, no read", async () => {
    await renderConsole("/console/staff/load", "coordinator");
    expect(await screen.findByText("Bu sayfaya erişiminiz yok")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Personel yükü" })).toBeNull();
    expect(fake.callsOf("console_staff_load")).toEqual([]);
  });

  it.each(["owner", "manager"] as const)("shows the rows to the %s in the order of the server, with the menu item", async (role) => {
    await renderConsole("/console/staff/load", role);
    await screen.findByRole("rowheader", { name: "Burak Tuna" });
    expect(names()).toEqual(["Burak Tuna", "Elif Şahin", "Gülay Öztürk", "Hakan Çelik", "Selin Akın"]);
    expect(screen.getByRole("link", { name: "Personel yükü" }).getAttribute("aria-current")).toBe("page");
    expect(fake.callsOf("console_staff_load")).toHaveLength(1);
    expect(screen.getByText(/· 5 kişi$/).getAttribute("role")).toBe("status");
    expect(screen.getByText("2 kişi eşik üstünde. Yeni atamalarda bunu göz önünde tutabilirsiniz. 1 kişi düşük yükte.")).toBeTruthy();
  });

  it("writes the level with its word and reasons, marks the value that set it, and shows an absence as dates", async () => {
    await renderConsole("/console/staff/load");
    await screen.findByRole("rowheader", { name: "Burak Tuna" });
    const burak = within(rowOf("Burak Tuna"));
    expect(burak.getByText("Yüksek")).toBeTruthy();
    expect(burak.getByText("haftalık vardiya, gece payı")).toBeTruthy();
    expect(burak.getByText("48 sa").tagName).toBe("STRONG");
    expect(burak.getByText("48 sa").parentElement?.textContent).toBe("48 sa eşik üstünde");
    expect(burak.getByText("22 sa").tagName).toBe("STRONG");
    expect(burak.getByText("6").tagName).toBe("SPAN");
    expect(within(rowOf("Gülay Öztürk")).getByText("Aşırı")).toBeTruthy();
    expect(within(rowOf("Gülay Öztürk")).getByText("13").tagName).toBe("STRONG");
    expect(within(rowOf("Elif Şahin")).getByText("Düşük")).toBeTruthy();
    expect(within(rowOf("Elif Şahin")).getByText("—")).toBeTruthy();
    expect(within(rowOf("Hakan Çelik")).getByText("Müsait değil · 24 Ara 2026 – 28 Ara 2026")).toBeTruthy();
    expect(within(rowOf("Selin Akın")).getByText("12 tamam · 0 kaçan")).toBeTruthy();
    expect(screen.getByText("Bu ekran iş dağılımı içindir, kişi değerlendirmesi değildir.")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/sıralama|puan|en iyi|en kötü|performans/i);
  });

  it("keeps only the rows above a threshold when the chip is on, still by name, and offers a way out when none is left", async () => {
    await renderConsole("/console/staff/load");
    await screen.findByRole("rowheader", { name: "Burak Tuna" });
    const chip = screen.getByRole("button", { name: "Yalnız eşik üstü" });
    expect(chip.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(chip);
    expect(chip.getAttribute("aria-pressed")).toBe("true");
    expect(names()).toEqual(["Burak Tuna", "Gülay Öztürk"]);
    expect(screen.getByText(/· 2 kişi$/)).toBeTruthy();
    cleanup();
    fake.state.rpcs.console_staff_load = () => answer({ rows: [ROWS[4]] });
    await renderConsole("/console/staff/load");
    await screen.findByRole("rowheader", { name: "Selin Akın" });
    click("Yalnız eşik üstü");
    expect(screen.getByText("Eşik üstünde kimse yok.")).toBeTruthy();
    click("Süzgeci kaldır");
    expect(names()).toEqual(["Selin Akın"]);
    expect(fake.callsOf("console_staff_load")).toHaveLength(2);
  });

  it("reads the other range once when it is chosen", async () => {
    await renderConsole("/console/staff/load");
    await screen.findByRole("rowheader", { name: "Burak Tuna" });
    click("Son 30 gün");
    await waitFor(() => expect(fake.callsOf("console_staff_load")).toHaveLength(2));
    const [week, month] = fake.callsOf("console_staff_load") as { p_from: string; p_to: string }[];
    expect(Date.parse(week?.p_to ?? "") - Date.parse(week?.p_from ?? "")).toBe(6 * 86_400_000);
    expect(Date.parse(month?.p_to ?? "") - Date.parse(month?.p_from ?? "")).toBe(29 * 86_400_000);
  });

  it("draws the rows of an organization whose contract ended, with the zeros the server answers, and no error", async () => {
    const idle = { assigned_groups: 0, shift_minutes: 0, night_minutes: 0, weekend_minutes: 0, peak_week_minutes: 0, visits_completed: 0, visits_missed: 0, visits_auto_closed: 0, dose_records: 0, open_alerts: 0, longest_streak_days: 0, shortest_rest_hours: null, level: "low" };
    fake.state.rpcs.console_staff_load = () => answer({ rows: [row("selin", "Selin Akın", idle), row("burak", "Burak Tuna", idle)] });
    await renderConsole("/console/staff/load");
    await screen.findByRole("rowheader", { name: "Selin Akın" });
    expect(names()).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Yeniden dene" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says what is missing when there are no rows, and draws dashes for an organization without shifts", async () => {
    fake.state.rpcs.console_staff_load = () => answer({ rows: [] });
    await renderConsole("/console/staff/load");
    expect(await screen.findByText("Bu aralıkta kayıt yok")).toBeTruthy();
    expect(screen.getByText("Vardiya ve ziyaretler girildikçe yük burada görünür.")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    cleanup();
    fake.state.rpcs.console_staff_load = () => answer({ has_shifts: false, rows: [row("selin", "Selin Akın", { shift_minutes: null, night_minutes: null, weekend_minutes: null, peak_week_minutes: null, longest_streak_days: null, shortest_rest_hours: null })] });
    await renderConsole("/console/staff/load");
    await screen.findByRole("rowheader", { name: "Selin Akın" });
    expect(within(rowOf("Selin Akın")).getAllByText("—")).toHaveLength(4);
    expect(screen.getByText("Vardiya planlanmadığı için düzey yalnız hasta sayısından hesaplanır.")).toBeTruthy();
  });

  it("shows the spinner state while reading, the error with a retry, and a note when the list was cut", async () => {
    let release: (value: unknown) => void = () => undefined;
    fake.state.rpcs.console_staff_load = () => new Promise((resolve) => { release = resolve; });
    await renderConsole("/console/staff/load");
    await waitFor(() => expect(fake.callsOf("console_staff_load")).toHaveLength(1));
    expect(document.querySelector(".pc-loading[aria-busy='true']")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Yalnız eşik üstü" })).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    release(answer({ is_truncated: true }));
    expect(await screen.findByText("Liste kısaltıldı: ilk 5 kişi gösteriliyor.")).toBeTruthy();
    cleanup();
    let isDown = true;
    fake.state.rpcs.console_staff_load = () => {
      if (isDown) throw new DbError("down", "08006");
      return answer();
    };
    await renderConsole("/console/staff/load");
    const retry = await screen.findByRole("button", { name: "Yeniden dene" });
    expect(screen.queryByRole("table")).toBeNull();
    isDown = false;
    fireEvent.click(retry);
    expect(await screen.findByRole("rowheader", { name: "Burak Tuna" })).toBeTruthy();
  });

  it("saves the thresholds after checking them, and reads the table again", async () => {
    await renderConsole("/console/staff/load");
    await screen.findByRole("rowheader", { name: "Burak Tuna" });
    expect(screen.getByText(/Haftalık vardiya 45 sa üstü Yüksek, 60 sa üstü Aşırı · Hasta 8 \/ 12 · Gece payı %40 \(22:00–06:00\) · en az 11 sa dinlenme\./)).toBeTruthy();
    click("Eşikleri düzenle");
    type("Haftalık vardiya · Aşırı", "40");
    click("Eşikleri kaydet");
    expect(await screen.findByText("“Aşırı” eşiği “Yüksek” eşiğinden büyük olmalı.")).toBeTruthy();
    expect(fake.callsOf("org_save_load_settings")).toEqual([]);
    type("Haftalık vardiya · Aşırı", "58");
    type("Gece payı", "35");
    click("Eşikleri kaydet");
    await waitFor(() => expect(fake.callsOf("org_save_load_settings")).toEqual([{ p_org_id: "o1", p_weekly_hours_high: 45, p_weekly_hours_over: 58, p_patients_high: 8, p_patients_over: 12, p_night_ratio_high: 0.35, p_min_rest_hours: 11 }]));
    await waitFor(() => expect(fake.callsOf("console_staff_load")).toHaveLength(2));
    expect(screen.queryByRole("button", { name: "Eşikleri kaydet" })).toBeNull();
  });

  it("marks a person as away with two dates, says when the dates overlap, and removes the mark", async () => {
    await renderConsole("/console/staff/load");
    fireEvent.click(await screen.findByRole("link", { name: "Selin Akın" }));
    expect(await screen.findByRole("heading", { name: "Selin Akın" })).toBeTruthy();
    expect(screen.getByText("En yoğun hafta").nextElementSibling?.textContent).toBe("38 sa");
    click("Müsait değil işaretle");
    expect(screen.getByText("Neden sorulmaz ve saklanmaz.")).toBeTruthy();
    type("Başlangıç", "2026-12-26");
    type("Bitiş", "2026-12-24");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Müsait değil işaretle" }));
    expect(await screen.findByText("Bitiş, başlangıçtan önce olamaz.")).toBeTruthy();
    expect(fake.callsOf("org_set_absence")).toEqual([]);
    fake.state.rpcs.org_set_absence = () => {
      throw new DbError("ABSENCE_OVERLAP");
    };
    type("Bitiş", "2026-12-28");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Müsait değil işaretle" }));
    expect(await screen.findByText(/çakışan bir müsait olmama aralığı var/)).toBeTruthy();
    fake.state.rpcs.org_set_absence = () => ({ absence_id: "a2", status: "created" });
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Müsait değil işaretle" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(fake.callsOf("org_set_absence").at(-1)).toEqual({ p_member_id: "m-selin", p_starts_on: "2026-12-26", p_ends_on: "2026-12-28" });

    fireEvent.click(screen.getByRole("link", { name: "Hakan Çelik" }));
    expect(await screen.findByText("Müsait değil: 24 Ara 2026 – 28 Ara 2026")).toBeTruthy();
    click("Müsait değil işaretini kaldır");
    await waitFor(() => expect(fake.callsOf("org_clear_absence")).toEqual([{ p_absence_id: "a1" }]));
  });
});
