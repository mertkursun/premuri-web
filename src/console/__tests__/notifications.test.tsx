import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { memberRow, minutesAgo } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click, type } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");
const { fetchMyDeliveries, fetchMyNotifyPrefs, fetchNotifyRules, markDeliveriesSeen, parseDeliveries, parseNotifyPrefs, parseRule, saveMyNotifyPrefs, saveNotifyRules } = await import("../services/notifications");
const { canAddStep, changeCount, DEFAULT_RULES, dropStep, EDITOR_TARGETS, MAX_QUIET_HOURS, nextStep, putRule, quietProblem, ruleProblems, stepsOf } = await import("../lib/notifyModel");
const { NOTIFY_KINDS, NOTIFY_TARGETS } = await import("../types/notify");

const SQL = Object.values(import.meta.glob<string>("../../../../premuri/supabase/migrations/20270120000005_*.sql", { query: "?raw", import: "default", eager: true })).join("\n");
const QUIET_SQL = Object.values(import.meta.glob<string>("../../../../premuri/supabase/migrations/20270120000018_*.sql", { query: "?raw", import: "default", eager: true })).join("\n");
const CONTRACT_ENDED = "Kurum sözleşmesi etkin değil. Kurum sahibi Premuri ile iletişime geçmeli.";

const ruleRow = (kind: string, step: number, targets: string[], after: number | null, over: Record<string, unknown> = {}) => ({
  org_id: "o1", kind, step, targets, channel: "email", mode: after === null ? "daily" : "delay", after_minutes: after ?? 0, daily_at: after === null ? "09:00:00" : null, ignores_quiet_hours: kind === "sos", ...over,
});
const RULES = [ruleRow("sos", 1, ["coordinators"], 0), ruleRow("sos", 2, ["managers"], 10), ruleRow("checkin_missed", 1, ["coordinators"], 15), ruleRow("checkin_missed", 2, ["managers"], 60), ruleRow("stock_low", 1, ["coordinators"], null)];
const PREFS = { email_kinds: ["sos", "visit_missed"], quiet_from: "23:00", quiet_to: "07:00", staff_mode: "all", locked_kinds: ["sos"], timezone: "Europe/Istanbul" };
const delivery = (id: string, kind: string, over: Record<string, unknown> = {}) => ({ id, kind, alert_id: null, alert_count: 1, step: 1, channel: "email", status: "sent", sent_at: minutesAgo(30), ...over });
const DELIVERIES = {
  unread: 2,
  rows: [delivery("d1", "sos", { alert_id: "a-1" }), delivery("d2", "dose_late", { alert_count: 2, status: "skipped_quiet", alert_id: "a-2" }), delivery("d3", "stock_low", { status: "failed" }), delivery("d4", "invite_expiring"), delivery("d5", "contract_ending")],
};
const sentRules = () => (fake.callsOf("org_save_notify_rules").at(-1) as { p_rules: Record<string, unknown>[] } | undefined)?.p_rules ?? [];
const rulesCard = () => within(document.getElementById("settings-notifyRules") as HTMLElement);
/** The page loads on demand: the cards are there a moment after the shell. */
const openSettings = async (role: "owner" | "manager" | "coordinator" = "owner") => {
  await renderConsole("/console/settings", role);
  await waitFor(() => expect(document.getElementById("settings-myNotify")).toBeTruthy());
};
const prefsCard = () => within(document.getElementById("settings-myNotify") as HTMLElement);

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.tables.org_members = [memberRow("ayse", "owner"), memberRow("can", "coordinator")];
  fake.state.rpcs.org_staff_directory = () => [];
  fake.state.tables.org_notification_rules = RULES;
  fake.state.rpcs.org_save_notify_rules = ({ p_rules }) => ({ status: "saved", count: (p_rules as unknown[]).length });
  fake.state.rpcs.org_get_my_notify_prefs = () => PREFS;
  fake.state.rpcs.org_save_my_notify_prefs = () => ({ status: "saved" });
  fake.state.rpcs.console_my_deliveries = () => DELIVERIES;
  fake.state.rpcs.org_mark_deliveries_seen = () => ({ seen_at: minutesAgo(0) });
});
afterEach(() => {
  cleanup();
  clearFlash();
});

describe("notification services", () => {
  it("reads the rules from the table and calls the functions with the parameters of the migration", async () => {
    const rules = await fetchNotifyRules("o1");
    expect(fake.state.reads).toContain("org_notification_rules");
    expect(rules.ok && rules.data[4]).toEqual({ kind: "stock_low", step: 1, channel: "email", targets: ["coordinators"], mode: "daily", afterMinutes: 0, dailyAt: "09:00", ignoresQuietHours: false });
    await saveNotifyRules("o1", rules.ok ? rules.data.slice(0, 1) : []);
    await fetchMyNotifyPrefs("o1");
    await saveMyNotifyPrefs("o1", ["sos"], null, null);
    await fetchMyDeliveries("o1");
    await markDeliveriesSeen("o1");
    expect(fake.callsOf("org_save_notify_rules")).toEqual([{ p_org_id: "o1", p_rules: [{ kind: "sos", step: 1, channel: "email", targets: ["coordinators"], mode: "delay", after_minutes: 0, daily_at: null, ignores_quiet_hours: true }] }]);
    expect(fake.callsOf("org_save_my_notify_prefs")).toEqual([{ p_org_id: "o1", p_email_kinds: ["sos"], p_quiet_from: null, p_quiet_to: null }]);
    expect(fake.callsOf("console_my_deliveries")).toEqual([{ p_org_id: "o1" }]);
    expect(fake.callsOf("org_mark_deliveries_seen")).toEqual([{ p_org_id: "o1" }]);
    for (const call of fake.state.calls) {
      const body = new RegExp(`function public\\.${call.name}\\s*\\(([^)]*)\\)`).exec(SQL)?.[1];
      if (SQL === "") continue;
      expect(body, call.name).toBeDefined();
      for (const param of Object.keys(call.args as object)) expect(body, `${call.name}.${param}`).toContain(param);
    }
  });

  it.skipIf(SQL === "")("knows the kinds, targets, rule fields and default rules of the migration", () => {
    const list = (name: string) => [...(new RegExp(`${name} constant text\\[\\] := array\\[([^\\]]+)\\]`).exec(SQL)?.[1] ?? "").matchAll(/'(\w+)'/g)].map((match) => match[1]);
    expect(list("c_kinds").sort()).toEqual([...NOTIFY_KINDS].sort());
    expect(list("c_targets").sort()).toEqual([...NOTIFY_TARGETS].sort());
    expect(SQL).toMatch(/select on table public\.org_notification_rules to authenticated/);
    for (const key of Object.keys(ruleRow("sos", 1, [], 0)).filter((key) => key !== "org_id")) expect(SQL, key).toContain(`p_rule -> '${key}'`);
    for (const key of [...Object.keys(PREFS), ...Object.keys(delivery("d", "sos")), "unread", "rows"]) expect(SQL, key).toContain(`'${key}'`);
    const seed = [...SQL.matchAll(/\('(\w+)', (\d), array\[([^\]]+)\], '(delay|daily)', (\d+), (null(?:::time)?|time '(\d\d:\d\d)')\)/g)].map((match) => ({
      kind: match[1], step: Number(match[2]), targets: [...(match[3] ?? "").matchAll(/'(\w+)'/g)].map((item) => item[1]), channel: "email", mode: match[4], afterMinutes: Number(match[5]), dailyAt: match[7] ?? null, ignoresQuietHours: match[1] === "sos",
    }));
    expect(seed).toHaveLength(13);
    expect(seed).toEqual(DEFAULT_RULES);
  });

  it("refuses a rule, a preference or a delivery it does not understand", () => {
    expect(parseRule(ruleRow("sos", 1, ["coordinators", "on_call"], 0))?.targets).toEqual(["coordinators", "on_call"]);
    for (const bad of [ruleRow("fire", 1, ["owners"], 0), ruleRow("sos", 4, ["owners"], 0), ruleRow("sos", 1, ["everyone"], 0), ruleRow("sos", 1, [], 0), ruleRow("sos", 1, ["owners"], 0, { channel: "fax" }), ruleRow("sos", 1, ["owners"], 0, { daily_at: "soon" }), ruleRow("sos", 1, ["owners"], 0, { ignores_quiet_hours: "yes" })]) expect(parseRule(bad)).toBeNull();
    expect(parseNotifyPrefs(PREFS)).toEqual({ emailKinds: ["sos", "visit_missed"], quietFrom: "23:00", quietTo: "07:00", staffMode: "all", lockedKinds: ["sos"], timeZone: "Europe/Istanbul" });
    expect(parseNotifyPrefs({ ...PREFS, quiet_from: null, quiet_to: null })).toMatchObject({ quietFrom: null, quietTo: null });
    for (const bad of [{ ...PREFS, email_kinds: ["sos", "gossip"] }, { ...PREFS, extra: 1 }, { ...PREFS, staff_mode: "never" }, { ...PREFS, quiet_from: "late" }, null]) expect(parseNotifyPrefs(bad)).toBeNull();
    expect(parseDeliveries(DELIVERIES)?.rows[1]).toEqual({ id: "d2", kind: "dose_late", alertId: "a-2", alertCount: 2, step: 1, channel: "email", status: "skipped_quiet", sentAt: DELIVERIES.rows[1]?.sent_at });
    for (const bad of [{ unread: 1, rows: [delivery("d", "sos", { status: "lost" })] }, { unread: 1, rows: [delivery("d", "sos", { patient_name: "Ayten" })] }, { unread: "2", rows: [] }, { unread: 0, rows: [], more: true }]) expect(parseDeliveries(bad)).toBeNull();
  });
});

describe("notification rule model", () => {
  const [sos1, sos2, sos3, visit1] = [DEFAULT_RULES[0], DEFAULT_RULES[1], DEFAULT_RULES[2], DEFAULT_RULES[3]];
  if (!sos1 || !sos2 || !sos3 || !visit1) throw new Error("defaults");

  it("never offers the on-call coordinator", () => {
    expect(EDITOR_TARGETS).toEqual(["coordinators", "managers", "owners"]);
  });

  it("adds, replaces and removes steps without leaving a gap", () => {
    expect(canAddStep(DEFAULT_RULES, "sos")).toBe(false);
    expect(canAddStep(DEFAULT_RULES, "visit_missed")).toBe(true);
    expect(canAddStep(DEFAULT_RULES, "stock_low")).toBe(false);
    expect(nextStep(DEFAULT_RULES, "visit_missed")).toMatchObject({ step: 3, mode: "delay", afterMinutes: 75 });
    expect(nextStep([], "contract_ending")).toMatchObject({ step: 1, mode: "daily", dailyAt: "09:00" });
    expect(stepsOf(dropStep(DEFAULT_RULES, "sos", 2), "sos").map((item) => [item.step, item.afterMinutes])).toEqual([[1, 0], [2, 30]]);
    expect(stepsOf(putRule(DEFAULT_RULES, { ...visit1, mode: "daily", afterMinutes: 0, dailyAt: "08:00" }), "visit_missed")).toHaveLength(1);
    expect(changeCount(DEFAULT_RULES, DEFAULT_RULES)).toBe(0);
    expect(changeCount(DEFAULT_RULES, putRule(DEFAULT_RULES, { ...sos2, targets: ["managers", "owners"] }))).toBe(1);
    expect(changeCount(DEFAULT_RULES, dropStep(DEFAULT_RULES, "sos", 3))).toBe(1);
  });

  it("names every mistake the server would refuse", () => {
    expect(ruleProblems(DEFAULT_RULES)).toEqual([]);
    expect(ruleProblems(putRule(DEFAULT_RULES, { ...sos2, afterMinutes: 0 }))).toEqual([{ code: "order", kind: "sos", step: 2, min: 1 }]);
    expect(ruleProblems(putRule(DEFAULT_RULES, { ...sos3, afterMinutes: 721 }))).toEqual([{ code: "range", kind: "sos", step: 3 }]);
    expect(ruleProblems(putRule(DEFAULT_RULES, { ...sos1, targets: [] }))).toEqual([{ code: "targets", kind: "sos", step: 1 }]);
    expect(ruleProblems([{ ...sos1, kind: "contract_ending" }])).toEqual([{ code: "summary", kind: "contract_ending", step: 1 }]);
    expect(quietProblem("23:00", "")).toBe("half");
    expect(quietProblem("23:00", "23:00")).toBe("same");
    expect(quietProblem("", "")).toBeNull();
    expect(quietProblem("23:00", "07:00")).toBeNull();
    /* The window is counted forward from its start, over midnight too; 16 hours is the most (20270120000018). */
    expect(quietProblem("08:00", "00:00")).toBeNull();
    expect(quietProblem("20:00", "12:00")).toBeNull();
    expect(quietProblem("08:00", "00:01")).toBe("long");
    expect(quietProblem("20:00", "12:01")).toBe("long");
    expect(quietProblem("07:00", "06:59")).toBe("long");
    expect(MAX_QUIET_HOURS).toBe(16);
    if (QUIET_SQL !== "") expect(QUIET_SQL).toContain(`c_max_quiet_minutes constant int := ${MAX_QUIET_HOURS * 60};`);
  });
});

describe("notification management", () => {
  const open = async (role: "owner" | "manager" | "coordinator" = "owner") => {
    await openSettings(role);
    await waitFor(() => expect(document.querySelector("#settings-notifyRules table")).toBeTruthy());
  };

  it.each(["owner", "manager"] as const)("lets the %s edit a step: several targets, no on-call choice, focus on the first box", async (role) => {
    await open(role);
    const cell = rulesCard().getByRole("button", { name: "Açık SOS, 1. basamak: Koordinatörler, Hemen · e-posta · sessiz saatte de" });
    expect(cell.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(cell);
    expect(cell.getAttribute("aria-expanded")).toBe("true");
    const editor = within(document.getElementById(cell.getAttribute("aria-controls") ?? "") as HTMLElement);
    expect(document.activeElement).toBe(editor.getByLabelText("Koordinatörler"));
    expect(editor.getAllByRole("checkbox").map((box) => box.parentElement?.querySelector("label")?.textContent)).toEqual(["Koordinatörler", "Yöneticiler", "Kurum sahipleri", "Kişinin sessiz saatlerinde de gönder"]);
    expect(editor.queryByText(/Nöbetçi/)).toBeNull();
    expect(editor.getByText("Kanal: e-posta. Telefona bildirim ve SMS yakında eklenecek.")).toBeTruthy();
    fireEvent.click(editor.getByLabelText("Koordinatörler"));
    fireEvent.click(editor.getByRole("button", { name: "Tamam" }));
    expect(editor.getByRole("alert").textContent).toBe("En az bir hedef seçin.");
    fireEvent.click(editor.getByLabelText("Koordinatörler"));
    fireEvent.click(editor.getByLabelText("Yöneticiler"));
    expect(editor.getByText("Şu an kurumda yönetici yok; bu basamak o hedefte kimseye gitmez.")).toBeTruthy();
    fireEvent.click(editor.getByRole("button", { name: "Tamam" }));
    expect(rulesCard().getByRole("button", { name: /^Açık SOS, 1\. basamak: Koordinatörler \+ Yöneticiler, Hemen/ })).toBeTruthy();
    expect(rulesCard().getByText("Kaydedilmemiş 1 değişiklik var.").getAttribute("role")).toBe("status");
    expect(fake.callsOf("org_save_notify_rules")).toEqual([]);
    fireEvent.click(rulesCard().getByRole("button", { name: "Kuralları kaydet" }));
    await waitFor(() => expect(sentRules()).toHaveLength(5));
    expect(sentRules().find((rule) => rule.kind === "sos" && rule.step === 1)).toEqual({ kind: "sos", step: 1, channel: "email", targets: ["coordinators", "managers"], mode: "delay", after_minutes: 0, daily_at: null, ignores_quiet_hours: true });
    expect(sentRules().every((rule) => rule.channel === "email" && !(rule.targets as string[]).includes("on_call"))).toBe(true);
  });

  it("says which step is too early instead of sending, then sends the whole set", async () => {
    await open();
    fireEvent.click(rulesCard().getByRole("button", { name: /^İyiyim gelmedi, 2\. basamak/ }));
    type("Kaç dakika sonra", "15");
    click("Tamam");
    fireEvent.click(rulesCard().getByRole("button", { name: "Kuralları kaydet" }));
    expect(await rulesCard().findByText("İyiyim gelmedi: 2. basamak 1. basamaktan sonra olmalı. En az 16 dk girin.")).toBeTruthy();
    expect(fake.callsOf("org_save_notify_rules")).toEqual([]);
    fireEvent.click(rulesCard().getByRole("button", { name: /^İyiyim gelmedi, 2\. basamak/ }));
    type("Kaç dakika sonra", "900");
    click("Tamam");
    expect(screen.getByText("0 ile 720 arasında bir tam sayı girin.")).toBeTruthy();
    type("Kaç dakika sonra", "45");
    click("Tamam");
    fireEvent.click(rulesCard().getByRole("button", { name: "Kuralları kaydet" }));
    await waitFor(() => expect(sentRules().find((rule) => rule.kind === "checkin_missed" && rule.step === 2)?.after_minutes).toBe(45));
  });

  it("adds the next step only, removes a step, and offers a summary on the first step alone", async () => {
    await open();
    expect(rulesCard().getByRole("button", { name: "Basamak ekle: Açık SOS, 3. basamak" })).toBeTruthy();
    expect(rulesCard().queryByRole("button", { name: "Basamak ekle: Kaçan ziyaret, 2. basamak" })).toBeNull();
    expect(rulesCard().queryByRole("button", { name: /Basamak ekle: Stok kritik/ })).toBeNull();
    fireEvent.click(rulesCard().getByRole("button", { name: "Basamak ekle: Açık SOS, 3. basamak" }));
    expect(screen.queryByLabelText("Ne zaman")).toBeNull();
    expect((screen.getByLabelText("Kaç dakika sonra") as HTMLInputElement).value).toBe("25");
    expect(screen.queryByRole("button", { name: "Basamağı kaldır" })).toBeNull();
    click("Tamam");
    expect(rulesCard().getByRole("button", { name: /^Açık SOS, 3\. basamak: Yöneticiler, 25 dk sonra/ })).toBeTruthy();
    fireEvent.click(rulesCard().getByRole("button", { name: /^Açık SOS, 2\. basamak/ }));
    click("Basamağı kaldır");
    expect(rulesCard().getByRole("button", { name: /^Açık SOS, 2\. basamak: Yöneticiler, 25 dk sonra/ })).toBeTruthy();
    fireEvent.click(rulesCard().getByRole("button", { name: "Basamak ekle: Sözleşme bitişi, 1. basamak" }));
    expect(screen.queryByLabelText("Kaç dakika sonra")).toBeNull();
    expect((screen.getByLabelText("Özet saati") as HTMLInputElement).value).toBe("09:00");
    fireEvent.keyDown(screen.getByLabelText("Özet saati"), { key: "Escape" });
    expect(screen.queryByLabelText("Özet saati")).toBeNull();
    expect(rulesCard().getByText("Kaydedilmemiş 1 değişiklik var.")).toBeTruthy();
  });

  it("keeps what was entered when the server refuses, and resets to the defaults after a question", async () => {
    fake.state.rpcs.org_save_notify_rules = () => {
      throw new DbError("STEP_ORDER");
    };
    await open();
    fireEvent.click(rulesCard().getByRole("button", { name: /^Açık SOS, 2\. basamak/ }));
    type("Kaç dakika sonra", "20");
    click("Tamam");
    fireEvent.click(rulesCard().getByRole("button", { name: "Kuralları kaydet" }));
    expect(await rulesCard().findByText("Her basamak bir öncekinden sonra olmalı. Süreleri artan sırada girin.")).toBeTruthy();
    expect(rulesCard().getByRole("button", { name: /^Açık SOS, 2\. basamak: Yöneticiler, 20 dk sonra/ })).toBeTruthy();
    fake.state.rpcs.org_save_notify_rules = ({ p_rules }) => ({ status: "saved", count: (p_rules as unknown[]).length });
    fireEvent.click(rulesCard().getByRole("button", { name: "Varsayılana dön" }));
    const dialog = within(screen.getByRole("dialog", { name: "Bildirim kuralları varsayılana dönsün mü?" }));
    expect(dialog.getByText("8 uyarı türünün kuralları Premuri varsayılanlarıyla değiştirilir.")).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Varsayılana dön" }));
    await waitFor(() => expect(sentRules()).toHaveLength(13));
  });

  it("ticks and locks the quiet-hours box of an SOS step, says why, and never sends false for it", async () => {
    /* A row stored before the server rule: the box is ticked all the same. */
    fake.state.tables.org_notification_rules = [ruleRow("sos", 1, ["coordinators"], 0, { ignores_quiet_hours: false }), ruleRow("checkin_missed", 1, ["coordinators"], 15)];
    await open();
    fireEvent.click(rulesCard().getByRole("button", { name: "Açık SOS, 1. basamak: Koordinatörler, Hemen · e-posta · sessiz saatte de" }));
    const sos = screen.getByLabelText("Kişinin sessiz saatlerinde de gönder") as HTMLInputElement;
    expect([sos.checked, sos.disabled]).toEqual([true, true]);
    expect(document.getElementById(sos.getAttribute("aria-describedby") ?? "")?.textContent).toBe("Açık SOS sessiz saatte de her zaman gönderilir; bu ayar kapatılamaz.");
    fireEvent.click(sos);
    expect(sos.checked).toBe(true);
    click("Tamam");
    fireEvent.click(rulesCard().getByRole("button", { name: /^İyiyim gelmedi, 1\. basamak/ }));
    const other = screen.getByLabelText("Kişinin sessiz saatlerinde de gönder") as HTMLInputElement;
    expect([other.checked, other.disabled, other.getAttribute("aria-describedby")]).toEqual([false, false, null]);
    click("Tamam");
    fireEvent.click(rulesCard().getByRole("button", { name: "Kuralları kaydet" }));
    await waitFor(() => expect(sentRules()).toHaveLength(2));
    expect(sentRules().map((rule) => [rule.kind, rule.ignores_quiet_hours])).toEqual([["sos", true], ["checkin_missed", false]]);
    await saveNotifyRules("o1", [{ kind: "sos", step: 1, channel: "email", targets: ["owners"], mode: "delay", afterMinutes: 0, dailyAt: null, ignoresQuietHours: false }]);
    expect(sentRules()).toEqual([expect.objectContaining({ kind: "sos", ignores_quiet_hours: true })]);
  });

  it("says that the contract ended when the server refuses the rules for it, and keeps the draft", async () => {
    fake.state.rpcs.org_save_notify_rules = () => {
      throw new DbError("ORG_CONTRACT_INACTIVE");
    };
    await open();
    fireEvent.click(rulesCard().getByRole("button", { name: /^Açık SOS, 2\. basamak/ }));
    type("Kaç dakika sonra", "20");
    click("Tamam");
    fireEvent.click(rulesCard().getByRole("button", { name: "Kuralları kaydet" }));
    expect(await rulesCard().findByText(CONTRACT_ENDED)).toBeTruthy();
    expect(rulesCard().getByRole("button", { name: /^Açık SOS, 2\. basamak: Yöneticiler, 20 dk sonra/ })).toBeTruthy();
  });

  it("shows plain text and no action to a coordinator", async () => {
    await open("coordinator");
    expect(rulesCard().getByText("Kuralları kurum sahibi ve yöneticiler değiştirir.")).toBeTruthy();
    expect(rulesCard().queryAllByRole("button")).toEqual([]);
    expect(rulesCard().getByRole("rowheader", { name: "Açık SOS" }).closest("tr")?.textContent).toContain("KoordinatörlerHemen · e-posta · sessiz saatte de");
  });

  it("offers the defaults to an organization without rules, and a retry when the read fails", async () => {
    fake.state.tables.org_notification_rules = [];
    await openSettings();
    expect(await rulesCard().findByText("Bildirim kuralı tanımlı değil")).toBeTruthy();
    fireEvent.click(rulesCard().getByRole("button", { name: "Varsayılanları yükle" }));
    await waitFor(() => expect(sentRules()).toHaveLength(13));
    cleanup();
    fake.state.tables.org_notification_rules = [];
    await openSettings("coordinator");
    expect(await rulesCard().findByText("Kuralları kurum sahibi ve yöneticiler tanımlar.")).toBeTruthy();
    expect(rulesCard().queryByRole("button")).toBeNull();
    cleanup();
    fake.state.tables.org_notification_rules = [ruleRow("fire", 1, ["owners"], 0)];
    await openSettings();
    expect(await rulesCard().findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
    expect(rulesCard().queryByRole("table")).toBeNull();
  });
});

describe("my notifications", () => {
  it.each(["owner", "manager", "coordinator"] as const)("shows the %s the own kinds with SOS ticked, locked and explained", async (role) => {
    await openSettings(role);
    const sos = (await prefsCard().findByLabelText("Açık SOS")) as HTMLInputElement;
    expect(sos.checked).toBe(true);
    expect(sos.disabled).toBe(true);
    expect(document.getElementById(sos.getAttribute("aria-describedby") ?? "")?.textContent).toBe("Kurum kuralı gereği her zaman gelir.");
    expect((prefsCard().getByLabelText("Kaçan ziyaret") as HTMLInputElement).checked).toBe(true);
    expect((prefsCard().getByLabelText("Geciken doz") as HTMLInputElement).checked).toBe(false);
    expect(prefsCard().getByRole("group", { name: "E-posta gönderilecek türler" })).toBeTruthy();
    expect((prefsCard().getByLabelText("Sessiz saat başlangıcı") as HTMLInputElement).value).toBe("23:00");
    expect(prefsCard().getByText("Açık SOS sessiz saatte de gelir.")).toBeTruthy();
  });

  it("asks for both quiet hours or none, then saves the kinds with the locked one", async () => {
    await openSettings();
    fireEvent.click(await prefsCard().findByLabelText("Geciken doz"));
    fireEvent.click(prefsCard().getByLabelText("Kaçan ziyaret"));
    fireEvent.change(prefsCard().getByLabelText("Sessiz saat bitişi"), { target: { value: "" } });
    fireEvent.click(prefsCard().getByRole("button", { name: "Tercihleri kaydet" }));
    expect(await prefsCard().findByText("Sessiz saat için iki saati de girin ya da ikisini de boş bırakın.")).toBeTruthy();
    expect(fake.callsOf("org_save_my_notify_prefs")).toEqual([]);
    fireEvent.change(prefsCard().getByLabelText("Sessiz saat başlangıcı"), { target: { value: "" } });
    fireEvent.click(prefsCard().getByRole("button", { name: "Tercihleri kaydet" }));
    await waitFor(() => expect(fake.callsOf("org_save_my_notify_prefs")).toEqual([{ p_org_id: "o1", p_email_kinds: ["sos", "dose_late"], p_quiet_from: null, p_quiet_to: null }]));
  });

  it("names a quiet window longer than 16 hours before anything is sent, then saves a shorter one", async () => {
    await openSettings();
    fireEvent.change(await prefsCard().findByLabelText("Sessiz saat başlangıcı"), { target: { value: "08:00" } });
    fireEvent.change(prefsCard().getByLabelText("Sessiz saat bitişi"), { target: { value: "07:00" } });
    fireEvent.click(prefsCard().getByRole("button", { name: "Tercihleri kaydet" }));
    expect(await prefsCard().findByText("Sessiz saat aralığı en fazla 16 saat olabilir. Daha kısa bir aralık seçin.")).toBeTruthy();
    expect(prefsCard().getByLabelText("Sessiz saat bitişi").getAttribute("aria-invalid")).toBe("true");
    expect(fake.callsOf("org_save_my_notify_prefs")).toEqual([]);
    fireEvent.change(prefsCard().getByLabelText("Sessiz saat bitişi"), { target: { value: "00:00" } });
    expect(prefsCard().queryByText(/en fazla 16 saat/)).toBeNull();
    fireEvent.click(prefsCard().getByRole("button", { name: "Tercihleri kaydet" }));
    await waitFor(() => expect(fake.callsOf("org_save_my_notify_prefs")).toEqual([{ p_org_id: "o1", p_email_kinds: ["sos", "visit_missed"], p_quiet_from: "08:00", p_quiet_to: "00:00" }]));
  });

  it("says why when the server refuses, and offers a retry when the read fails", async () => {
    fake.state.rpcs.org_save_my_notify_prefs = () => {
      throw new DbError("KIND_LOCKED");
    };
    await openSettings();
    fireEvent.click(await prefsCard().findByLabelText("Geciken doz"));
    fireEvent.click(prefsCard().getByRole("button", { name: "Tercihleri kaydet" }));
    expect(await prefsCard().findByText("Açık SOS e-postası kurum kuralı gereği kapatılamaz.")).toBeTruthy();
    expect((prefsCard().getByLabelText("Geciken doz") as HTMLInputElement).checked).toBe(true);
    cleanup();
    fake.state.rpcs.org_get_my_notify_prefs = () => ({ ...PREFS, rank: 1 });
    await openSettings();
    expect(await prefsCard().findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
    expect(prefsCard().queryByLabelText("Açık SOS")).toBeNull();
  });
});

describe("notification centre", () => {
  const bell = () => screen.findByRole("button", { name: /^Bildirimler/ });

  it.each(["owner", "manager", "coordinator"] as const)("shows the %s the own deliveries behind a bell that counts the new ones", async (role) => {
    await renderConsole("/console", role);
    const button = await screen.findByRole("button", { name: "Bildirimler, 2 yeni" });
    expect(button.getAttribute("aria-haspopup")).toBe("dialog");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("dialog", { name: "Bildirimler" })).toBeNull();
    fireEvent.click(button);
    const box = within(screen.getByRole("dialog", { name: "Bildirimler" }));
    expect(document.activeElement).toBe(box.getByRole("heading", { name: "Bildirimler" }));
    const rows = box.getAllByRole("listitem");
    expect(rows).toHaveLength(5);
    expect(rows.map((item) => within(item).queryByText("Yeni") !== null)).toEqual([true, true, false, false, false]);
    expect(within(rows[0] as HTMLElement).getByText("1 açık SOS uyarısı")).toBeTruthy();
    expect(within(rows[0] as HTMLElement).getByRole("link", { name: "Uyarıyı aç: 1 açık SOS uyarısı" }).getAttribute("href")).toBe("/console/alerts?id=a-1");
    expect(within(rows[1] as HTMLElement).getByText("2 geciken doz")).toBeTruthy();
    expect(within(rows[1] as HTMLElement).getByText("Sessiz saatte atlandı")).toBeTruthy();
    expect(within(rows[2] as HTMLElement).getByText("E-posta gönderilemedi")).toBeTruthy();
    expect(within(rows[2] as HTMLElement).getByRole("link", { name: /^Uyarılara git/ }).getAttribute("href")).toBe("/console/alerts");
    expect(within(rows[3] as HTMLElement).queryByRole("link") !== null).toBe(role !== "coordinator");
    expect(within(rows[4] as HTMLElement).queryByRole("link") !== null).toBe(role === "owner");
    expect(box.getByText("Son 7 gün · size gönderilenler")).toBeTruthy();
    expect(fake.callsOf("console_my_deliveries")).toEqual([{ p_org_id: "o1" }]);
    fireEvent.keyDown(box.getByRole("heading", { name: "Bildirimler" }), { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Bildirimler" })).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it("closes when the keyboard leaves the bell and its panel, and stays open while focus moves inside", async () => {
    await renderConsole("/console");
    const button = await bell();
    fireEvent.click(button);
    const panel = screen.getByRole("dialog", { name: "Bildirimler" });
    const heading = within(panel).getByRole("heading", { name: "Bildirimler" });
    fireEvent.blur(heading, { relatedTarget: within(panel).getAllByRole("link")[0] });
    expect(screen.queryByRole("dialog", { name: "Bildirimler" })).not.toBeNull();
    /* A click on plain text inside the panel moves focus nowhere: the panel stays. */
    fireEvent.blur(heading, { relatedTarget: null });
    expect(screen.queryByRole("dialog", { name: "Bildirimler" })).not.toBeNull();
    fireEvent.blur(heading, { relatedTarget: document.getElementById("pc-title") });
    expect(screen.queryByRole("dialog", { name: "Bildirimler" })).toBeNull();
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });

  it("marks everything as read and counts again", async () => {
    let isSeen = false;
    fake.state.rpcs.console_my_deliveries = () => ({ ...DELIVERIES, unread: isSeen ? 0 : 12 });
    fake.state.rpcs.org_mark_deliveries_seen = () => {
      isSeen = true;
      return { seen_at: minutesAgo(0) };
    };
    await renderConsole("/console");
    const button = await screen.findByRole("button", { name: "Bildirimler, 12 yeni" });
    expect(within(button).getByText("9+")).toBeTruthy();
    fireEvent.click(button);
    click("Tümünü okundu say");
    await waitFor(() => expect(screen.getByRole("button", { name: "Bildirimler" })).toBeTruthy());
    expect(fake.callsOf("org_mark_deliveries_seen")).toEqual([{ p_org_id: "o1" }]);
    expect(screen.queryByText("Yeni")).toBeNull();
    expect(screen.queryByRole("button", { name: "Tümünü okundu say" })).toBeNull();
  });

  it("says so when nothing was sent, and draws no counter when the read fails", async () => {
    fake.state.rpcs.console_my_deliveries = () => ({ unread: 0, rows: [] });
    await renderConsole("/console");
    fireEvent.click(await bell());
    expect(await screen.findByText("Son 7 günde size bildirim gönderilmedi.")).toBeTruthy();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("dialog", { name: "Bildirimler" })).toBeNull();
    cleanup();
    fake.state.rpcs.console_my_deliveries = () => {
      throw new DbError("down", "08006");
    };
    await renderConsole("/console");
    const button = await screen.findByRole("button", { name: "Bildirimler" });
    await waitFor(() => expect(fake.callsOf("console_my_deliveries").length).toBeGreaterThan(0));
    expect(button.textContent).toBe("");
    fireEvent.click(button);
    expect(await within(screen.getByRole("dialog", { name: "Bildirimler" })).findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
  });
});
