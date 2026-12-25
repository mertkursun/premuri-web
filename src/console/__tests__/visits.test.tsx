import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toCsv } from "../lib/csv";
import { presetRange, rangeSpan } from "../lib/dateRange";
import { checkCorrection, correctionPatch, earliestCheckIn, toCorrection, visitLength } from "../lib/visitsModel";
import { parseVisit } from "../services/visits";
import type { OrgVisit } from "../types/org";
import { captureDownloads } from "./downloads";
import { createFake, DbError } from "./fakeSupabase";
import { consentRow, memberRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click, type } = await import("./renderConsole");

const ISTANBUL = "Europe/Istanbul";
const row = (id: string, over: Record<string, unknown> = {}) => ({
  id, org_id: "o1", group_id: "g-1", caregiver_user_id: "u-selin", caregiver_name_snapshot: "Selin Akın", shift_id: "s1", check_in_at: "2026-12-22T06:12:34.000Z", check_out_at: "2026-12-22T10:00:00.000Z", status: "completed", is_offline: false, is_corrected: false,
  check_in_distance_m: 40.4, check_out_distance_m: null, location_status_in: "ok", location_status_out: "ok", org_patients: { display_name: "Hatice Yıldırım" }, ...over,
});
const visit = (over: Record<string, unknown> = {}) => parseVisit(row("v", over)) as OrgVisit;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T08:00:00Z") });
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.tables.org_members = [memberRow("selin", "caregiver")];
  fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım"), patientRow("2", "İsmail Doğan")];
  fake.state.tables.org_group_consents = [consentRow("1")];
  fake.state.tables.org_visits = [
    row("v1", { check_in_at: "2026-12-23T07:00:00.000Z", check_out_at: null, status: "open" }),
    row("v2", { group_id: "g-2", caregiver_user_id: "u-esra", caregiver_name_snapshot: "=Esra", check_out_at: null, status: "auto_closed", check_in_distance_m: null, location_status_in: "unavailable", is_offline: true, shift_id: null, org_patients: { display_name: "İsmail Doğan" } }),
    row("v3", { is_corrected: true }),
    row("v0", { check_in_at: "2026-12-10T07:00:00.000Z" }),
  ];
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("CSV", () => {
  it("has a byte order mark, CRLF and quotes only where needed", () => {
    expect(toCsv(["Ad", "Not"], [["Şule", 'a;"b"'], [null, 3]], ";")).toBe('\uFEFFAd;Not\r\nŞule;"a;""b"""\r\n;3\r\n');
    expect(toCsv(["a"], [["x,y"]], ",")).toContain('"x,y"');
  });
  it("never hands over text as a formula; numbers stay numbers", () => {
    const cells = ["=1+1", "+90", "-2", "@SUM(A1)", "\t=1", " =1", "\r=1", "＝1", "Ali", -5];
    const lines = toCsv(["h"], cells.map((cell) => [cell]), ";").split("\r\n").slice(1, -1);
    expect(lines.slice(0, 4)).toEqual(["'=1+1", "'+90", "'-2", "'@SUM(A1)"]);
    expect(lines[4]).toBe("\"'\t=1\"");
    expect(lines[5]).toBe("' =1");
    expect(lines).toContain("'＝1");
    expect(lines.slice(-2)).toEqual(["Ali", "-5"]);
  });
});

describe("visit rules", () => {
  it("turns presets into days of the organization", () => {
    expect(presetRange("thisWeek", "2026-12-23")).toEqual({ from: "2026-12-21", to: "2026-12-27" });
    expect(presetRange("lastMonth", "2026-03-31")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(rangeSpan({ from: "2026-12-21", to: "2026-12-27" }, ISTANBUL)).toEqual({ fromIso: "2026-12-20T21:00:00.000Z", toIso: "2026-12-27T21:00:00.000Z" });
  });
  it("does not invent a length", () => {
    const now = new Date("2026-12-22T07:12:34Z");
    expect([visitLength(visit(), now), visitLength(visit({ status: "open", check_out_at: null }), now), visitLength(visit({ status: "auto_closed", check_out_at: null }), now), visitLength(visit({ status: "voided" }), now)]).toEqual([13_646_000, 3_600_000, null, null]);
  });
  it("sends only what changed and keeps untouched seconds", () => {
    const draft = { ...toCorrection(visit(), ISTANBUL), checkOut: "2026-12-22T13:30" };
    expect(correctionPatch(visit(), draft, ISTANBUL)).toEqual({ check_out_at: "2026-12-22T10:30:00.000Z" });
    expect(correctionPatch(visit(), { ...draft, checkOut: "2026-12-22T13:00", isVoided: true }, ISTANBUL)).toEqual({ status: "voided" });
  });
  it("checks order, future, reason and change", () => {
    const now = new Date("2026-12-23T08:00:00Z");
    const base = toCorrection(visit(), ISTANBUL);
    expect(checkCorrection(visit(), base, ISTANBUL, now)).toEqual({ reason: "short", form: "unchanged" });
    expect(checkCorrection(visit(), { ...base, checkOut: "2026-12-22T08:00", reason: "  ab " }, ISTANBUL, now)).toEqual({ checkOut: "order", reason: "short" });
    expect(checkCorrection(visit(), { ...base, checkOut: "2026-12-24T08:00", reason: "Telefon kapandı" }, ISTANBUL, now)).toEqual({ checkOut: "future" });
    expect(checkCorrection(visit(), { ...base, checkOut: "", reason: "Telefon kapandı" }, ISTANBUL, now)).toEqual({ checkOut: "required" });
  });
  /* 20270110000022, org_correct_visit: checked on the resulting pair, and only when a time is in the patch. */
  it("holds the server's limits to the minute: 24 hours long, 7 days before the record", () => {
    const now = new Date("2026-12-23T08:00:00Z");
    const recorded = visit({ check_in_at: "2026-12-22T06:12:00.000Z", created_at: "2026-12-22T06:12:34.000Z" });
    const errorsOf = (over: Partial<ReturnType<typeof toCorrection>>, of = recorded) => checkCorrection(of, { ...toCorrection(of, ISTANBUL), reason: "Telefon kapandı", ...over }, ISTANBUL, now);
    expect(errorsOf({ checkIn: "2026-12-21T13:00" })).toEqual({});
    expect(errorsOf({ checkIn: "2026-12-21T12:59" })).toEqual({ checkOut: "tooLong" });
    expect(errorsOf({ checkIn: "2026-12-15T09:13", checkOut: "2026-12-15T12:00" })).toEqual({});
    expect(errorsOf({ checkIn: "2026-12-15T09:12", checkOut: "2026-12-15T12:00" })).toEqual({ checkIn: "tooEarly" });
    expect(earliestCheckIn(recorded)?.toISOString()).toBe("2026-12-15T06:13:00.000Z");
    const late = visit({ check_in_at: "2026-12-10T06:00:00.000Z", check_out_at: "2026-12-12T06:00:00.000Z", created_at: "2026-12-22T06:12:34.000Z" });
    expect(errorsOf({ isVoided: true }, late)).toEqual({});
    expect(errorsOf({ checkOut: "2026-12-10T12:00" }, late)).toEqual({ checkIn: "tooEarly" });
  });
  it("compares the check-out with the seconds that are kept", () => {
    const base = { ...toCorrection(visit(), ISTANBUL), reason: "Telefon kapandı" };
    expect(checkCorrection(visit(), { ...base, checkOut: base.checkIn }, ISTANBUL, new Date("2026-12-23T08:00:00Z"))).toEqual({ checkOut: "order" });
  });
});

const open = async () => {
  await renderConsole("/console/visits");
  await screen.findByRole("link", { name: "İsmail Doğan" });
};

describe("visits screen", () => {
  it("shows this week with flags, length and distance", async () => {
    await open();
    expect(screen.getAllByRole("rowheader")).toHaveLength(3);
    const closed = within(screen.getByRole("link", { name: "İsmail Doğan" }).closest("tr") as HTMLElement);
    for (const flag of ["Otomatik kapandı", "Çevrimdışı", "Konum alınamadı", "Vardiyasız"]) expect(closed.getByText(flag)).toBeTruthy();
    expect(screen.getAllByText("40 m")).toHaveLength(2);
    expect(screen.getByText("3 ziyaret")).toBeTruthy();
  });

  it("filters by range, patient, caregiver and flag, and names the filter when nothing is left", async () => {
    await open();
    type("İşaret", "needsFix");
    expect(screen.getAllByRole("rowheader")).toHaveLength(1);
    type("Hasta", "g-1");
    expect(screen.getByText("Bu aralıkta süzgece uyan ziyaret yok: Hatice Yıldırım · Düzeltme bekleyen")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Süzgeçleri temizle" })[0] as HTMLElement);
    expect(screen.getAllByRole("rowheader")).toHaveLength(3);
    type("Tarih aralığı", "thisMonth");
    await waitFor(() => expect(screen.getAllByRole("rowheader")).toHaveLength(4));
  });

  it("corrects with a reason and lists the trail", async () => {
    fake.state.rpcs.org_correct_visit = () => null;
    fake.state.tables.org_visit_corrections = [{ id: "c1", visit_id: "v3", corrected_by: "u-me", reason: "Çıkış unutuldu", corrected_at: "2026-12-22T12:00:00Z", old_values: { check_in_at: "2026-12-22T06:12:34Z", check_out_at: null } }];
    await open();
    click(/^İsmail Doğan, .* ziyaretini düzelt$/);
    type("Yeni çıkış", "2026-12-22T13:00");
    click("Düzeltmeyi kaydet");
    expect(screen.getByText("En az 3 karakterlik bir gerekçe yazın.")).toBeTruthy();
    expect(fake.callsOf("org_correct_visit")).toEqual([]);
    type("Gerekçe", "Telefonun şarjı bitti");
    click("Düzeltmeyi kaydet");
    await waitFor(() => expect(fake.callsOf("org_correct_visit")).toEqual([{ p_visit_id: "v2", p_patch: { check_out_at: "2026-12-22T10:00:00.000Z" }, p_reason: "Telefonun şarjı bitti" }]));
    fireEvent.click(await screen.findByRole("button", { name: /^Düzeltme geçmişi/ }));
    expect(await screen.findByText("Çıkış unutuldu")).toBeTruthy();
    expect(screen.getByText(/^Önceki değer: 22 Ara 2026 09:12 → —$/)).toBeTruthy();
  });

  it("keeps the dialog open with the server's reason", async () => {
    fake.state.rpcs.org_correct_visit = () => {
      throw new DbError("NOT_ALLOWED", "42501");
    };
    await open();
    click(/^İsmail Doğan, .* ziyaretini düzelt$/);
    type("Yeni çıkış", "2026-12-22T13:00");
    type("Gerekçe", "Deneme");
    click("Düzeltmeyi kaydet");
    expect(await screen.findByText(/Bu işlem için yetkiniz yok/)).toBeTruthy();
  });
});

describe("limits of a correction", () => {
  const fix = async (checkIn: string, checkOut: string) => {
    await open();
    click(/^İsmail Doğan, .* ziyaretini düzelt$/);
    type("Yeni giriş", checkIn);
    type("Yeni çıkış", checkOut);
    type("Gerekçe", "Telefonun şarjı bitti");
    click("Düzeltmeyi kaydet");
  };
  const describedBy = (label: string) => (screen.getByLabelText(label).getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent).join(" ");
  const visits = () => fake.state.tables.org_visits as Record<string, unknown>[];
  const recordAt = (created: string) => {
    fake.state.tables.org_visits = visits().map((item) => ({ ...item, created_at: created }));
  };
  const refuse = (before: () => void = () => undefined) => {
    fake.state.rpcs.org_correct_visit = () => {
      before();
      throw new DbError("INVALID_INPUT");
    };
  };

  it("are named at the fields and stop the form before anything is sent", async () => {
    recordAt("2026-12-22T06:12:34.000Z");
    await fix("2026-12-21T09:00", "2026-12-22T13:00");
    expect(describedBy("Yeni çıkış")).toMatch(/en çok 24 saat sürebilir/);
    type("Yeni giriş", "2026-12-14T09:00");
    type("Yeni çıkış", "2026-12-14T12:00");
    click("Düzeltmeyi kaydet");
    expect(describedBy("Yeni giriş")).toMatch(/7 gün.*15 Ara 2026 09:13/);
    expect(screen.getByLabelText("Yeni giriş").getAttribute("aria-invalid")).toBe("true");
    expect(fake.callsOf("org_correct_visit")).toEqual([]);
  });

  it("puts the server's refusal at the same field when the visit has changed meanwhile", async () => {
    recordAt("2026-12-22T06:12:34.000Z");
    refuse(() => {
      fake.state.tables.org_visits = visits().map((item) => ({ ...item, check_in_at: "2026-12-20T06:00:00.000Z" }));
    });
    await open();
    click(/^İsmail Doğan, .* ziyaretini düzelt$/);
    type("Yeni çıkış", "2026-12-22T13:00");
    type("Gerekçe", "Telefonun şarjı bitti");
    click("Düzeltmeyi kaydet");
    await waitFor(() => expect(describedBy("Yeni çıkış")).toMatch(/en çok 24 saat sürebilir/));
    expect(screen.queryByText(/Girilen bilgilerden biri kabul edilmedi/)).toBeNull();
  });

  it("names both limits at the changed field when the reason stays unknown", async () => {
    recordAt("2026-12-22T06:12:34.000Z");
    refuse();
    await fix("2026-12-22T09:00", "2026-12-22T13:00");
    await waitFor(() => expect(describedBy("Yeni giriş")).toMatch(/Sunucu bu saati kabul etmedi/));
    expect(fake.callsOf("org_correct_visit")).toHaveLength(1);
  });
});

describe("visits CSV", () => {
  it("writes the audit row first, then the filtered rows with the chosen separator", async () => {
    const downloads = captureDownloads();
    fake.state.rpcs.org_log_export = () => null;
    await open();
    type("İşaret", "needsFix");
    click("CSV indir");
    click("İndir");
    await waitFor(() => expect(downloads.files).toHaveLength(1));
    expect(fake.callsOf("org_log_export")).toEqual([{ p_org_id: "o1", p_kind: "visits", p_count: 1 }]);
    const text = await downloads.read();
    expect(text.startsWith("\uFEFFHasta;Bakıcı;Giriş")).toBe(true);
    expect(text).toContain("İsmail Doğan;'=Esra;2026-12-22 09:12;;;;Otomatik kapandı;Çevrimdışı · Konum alınamadı · Vardiyasız");
    expect(text.trim().split("\r\n")).toHaveLength(2);
  });

  it("downloads nothing when the audit row cannot be written", async () => {
    const downloads = captureDownloads();
    await open();
    click("CSV indir");
    click("İndir");
    expect(await screen.findByText(/denetim kaydına yazılamadığı için dosya oluşturulmadı/)).toBeTruthy();
    expect(downloads.files).toEqual([]);
  });
});
