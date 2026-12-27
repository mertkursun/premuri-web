import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captureDownloads } from "./downloads";
import { createFake, DbError } from "./fakeSupabase";
import { seedFacility } from "./facilityRows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
/* Whether the mobile app can scan a wristband (`RESIDENT_SCAN_READY`): each test says which state it is about. */
const scan = vi.hoisted(() => ({ isReady: false }));
vi.mock("../lib/facility/constants", () => ({ get RESIDENT_SCAN_READY() { return scan.isReady; } }));
const { renderConsole, click } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/*.tsx"])).map((load) => load()));
const { default: i18n } = await import("../../i18n");
const { FACILITY_PATHS } = await import("../routes/facilityPaths");
const { roundColumns } = await import("../lib/facility/rounds");
const { marCsvRows, shortId } = await import("../lib/facility/medCsv");
const { parseRoundStatus } = await import("../services/facility/roundStatus");
const { parseMar } = await import("../services/facility/marParse");

type Over = Record<string, unknown>;
const lastCall = (name: string) => fake.callsOf(name).at(-1);
const choose = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const BOM = "\uFEFF";
const NOTICE = "Bu kayıt, mevzuatın öngördüğü ilaç takip defterinin yerine geçmez.";

const cell = (time: string | null, over: Over = {}) => ({ round_time: time, planned: 0, given: 0, not_given: 0, pending: 0, late: 0, not_expected: 0, postponed: 0, alert_status: null, ...over });
const statusAnswer = (over: Over = {}) => ({
  facility_id: "f1", day: "2026-12-26", today: "2026-12-26", timezone: "Europe/Istanbul", round_times: ["08:00", "20:00"], round_grace_min: 60, extra_field: 1,
  units: [
    { unit_id: "un-1", unit_name: "1. Kat", residents: 9, rounds: [cell("08:00:00", { planned: 19, given: 12, not_given: 1, pending: 2, late: 3, not_expected: 1, postponed: 1, alert_status: "open" }), cell("20:00"), cell(null, { planned: 2, pending: 2 })] },
    { unit_id: "un-2", unit_name: "2. Kat", residents: 0, rounds: [cell("08:00"), cell("20:00")] },
  ],
  ...over,
});

beforeEach(async () => {
  fake = createFake();
  seedFacility(fake);
  scan.isReady = false;
  await i18n.changeLanguage("tr");
});
afterEach(cleanup);

describe("round status", () => {
  it("opens on the round status, asks for the facility's today, and names every count in words", async () => {
    fake.state.rpcs.org_facility_round_status = () => statusAnswer();
    await renderConsole(FACILITY_PATHS.meds);
    const grid = await screen.findByRole("region", { name: "Tur durumu: birimler ve tur saatleri" });
    expect(lastCall("org_facility_round_status")).toEqual({ p_facility_id: "f1", p_unit_id: null, p_day: null });
    expect(within(grid).getAllByRole("columnheader").map((item) => item.textContent)).toEqual(["Birim", "08:00 turu", "20:00 turu", "Son turdan sonra"]);
    const first = within(grid).getByRole("row", { name: /1\. Kat/ });
    for (const text of ["9 sakin", "19 planlı doz", "12 verildi", "1 verilmedi (nedenli)", "2 bekliyor", "3 gecikti", "1 beklenmiyor", "1 ertelendi", "Geciken tur uyarısı açık", "Doz yok"]) expect(within(first).getAllByText(text).length, text).toBeGreaterThan(0);
    /* Numbers only: no cell leads anywhere, and the resident chart is not asked for. */
    expect(within(grid).queryAllByRole("link")).toEqual([]);
    expect(within(grid).queryAllByRole("button")).toEqual([]);
    expect(fake.callsOf("org_facility_mar")).toEqual([]);
    expect(screen.getByText(/"Gecikti" bir kayıttan okunmaz: kayıt yoktur ve tur saatinin üzerinden 60 dakikalık tolerans geçmiştir/)).toBeTruthy();
    expect(screen.getByText(NOTICE)).toBeTruthy();
  });

  it("asks for yesterday and tomorrow by the facility's date, for a unit by id, and again only on Yenile", async () => {
    fake.state.rpcs.org_facility_round_status = ({ p_day }) => statusAnswer({ day: p_day ?? "2026-12-26" });
    await renderConsole(FACILITY_PATHS.meds);
    await screen.findByRole("region", { name: "Tur durumu: birimler ve tur saatleri" });
    click("Dün");
    await waitFor(() => expect(lastCall("org_facility_round_status")).toEqual({ p_facility_id: "f1", p_unit_id: null, p_day: "2026-12-25" }));
    click("Yarın");
    await waitFor(() => expect(lastCall("org_facility_round_status")).toEqual({ p_facility_id: "f1", p_unit_id: null, p_day: "2026-12-27" }));
    await screen.findByRole("option", { name: "2. Kat" });
    choose("Birim", "un-2");
    await waitFor(() => expect(lastCall("org_facility_round_status")).toEqual({ p_facility_id: "f1", p_unit_id: "un-2", p_day: "2026-12-27" }));
    await screen.findByRole("region", { name: "Tur durumu: birimler ve tur saatleri" });
    const asked = fake.callsOf("org_facility_round_status").length;
    window.dispatchEvent(new Event("focus"));
    expect(fake.callsOf("org_facility_round_status")).toHaveLength(asked);
    click("Yenile");
    await waitFor(() => expect(fake.callsOf("org_facility_round_status")).toHaveLength(asked + 1));
  });

  it("says when there is no unit or no round, and what the server refuses", async () => {
    fake.state.rpcs.org_facility_round_status = () => statusAnswer({ units: [] });
    await renderConsole(FACILITY_PATHS.meds);
    expect(await screen.findByText("Gösterilecek birim yok")).toBeTruthy();
    cleanup();
    fake.state.rpcs.org_facility_round_status = () => statusAnswer({ round_times: [], units: [{ unit_id: "un-1", unit_name: "1. Kat", residents: 2, rounds: [] }] });
    await renderConsole(FACILITY_PATHS.meds);
    expect(await screen.findByText("Tur saati tanımlı değil")).toBeTruthy();
    cleanup();
    fake.state.rpcs.org_facility_round_status = () => { throw new DbError("INVALID_INPUT"); };
    await renderConsole(FACILITY_PATHS.meds);
    expect(await screen.findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
    /* A refused read does not take the facility pages away. */
    expect(screen.getByText("Tesis", { selector: ".pc-rail__heading" })).toBeTruthy();
  });

  it("refuses an answer with a count it cannot read, and keeps a time only a unit names", () => {
    const parsed = parseRoundStatus(statusAnswer());
    expect(parsed?.units[0]?.rounds[0]).toEqual({ roundTime: "08:00", counts: { planned: 19, given: 12, not_given: 1, pending: 2, late: 3, not_expected: 1, postponed: 1 }, alertStatus: "open" });
    expect(parsed ? roundColumns(parsed) : null).toEqual(["08:00", "20:00", null]);
    expect(parseRoundStatus(statusAnswer({ units: [{ unit_id: "un-1", unit_name: "1. Kat", residents: 1, rounds: [cell("08:00", { late: undefined })] }] }))).toBeNull();
    expect(parseRoundStatus(statusAnswer({ units: [{ unit_id: "un-1", unit_name: "1. Kat", residents: 1, rounds: [cell("sabah")] }] }))).toBeNull();
    const extra = parseRoundStatus(statusAnswer({ round_times: ["08:00"], units: [{ unit_id: "un-1", unit_name: null, residents: 1, rounds: [cell("12:30", { planned: 1, pending: 1, alert_status: "later" })] }] }));
    expect(extra ? roundColumns(extra) : null).toEqual(["08:00", "12:30"]);
    expect(extra?.units[0]?.rounds[0]?.alertStatus).toBeNull();
  });
});

const slot = (time: string, state: string, over: Over = {}) => ({ dose_time: time, state, is_planned: true, is_prompted: false, reason_code: null, note: null, recorded_by: null, recorded_by_name: null, recorded_at: null, client_recorded_at: null, witness_status: null, witness_user_id: null, witness_name: null, conflicts: 0, ...over });
const totals = { planned: 3, given: 1, declined: 1, not_given_reasoned: 0, postponed: 0, missed: 1, pending: 0, not_expected: 0, unplanned: 0, prn: 1, other_doses: 0, voids: 1, conflicts: 0 };
const marAnswer = () => ({
  org_patient_id: "0d4f6c1e-aaaa-4bbb-8ccc-123456789abc", group_id: "g-1", display_name: "Ayten Demir", birth_year: 1944, status: "admitted", unit_id: "un-1", unit_name: "1. Kat", room_name: "101", bed_label: "A",
  from: "2026-12-20", to: "2026-12-26", today: "2026-12-26", timezone: "Europe/Istanbul", round_grace_min: 60, totals,
  medications: [{
    medication_id: "med-1", name: "Metoprolol", dosage: "50 mg", intake_note: null, is_archived: false, is_deleted: false, order: null,
    days: [
      { day: "2026-12-25", slots: [slot("08:00", "given", { recorded_by: "u-1", recorded_by_name: "Selin Akın", recorded_at: "2026-12-25T05:04:00Z" }), slot("20:00", "declined", { reason_code: "refused", note: "=HYPERLINK(\"http://x\";\"y\")", recorded_by: "u-9", recorded_by_name: null, recorded_at: "2026-12-25T17:10:00Z" })] },
      { day: "2026-12-26", slots: [slot("08:00", "missed")] },
    ],
    prn: [{ log_id: "l-9", given_at: "2026-12-25T12:00:00Z", given_by: "u-1", given_by_name: "Selin Akın", reason_code: "pain", note: "+90 555", is_over_limit: true, followup_due_at: null, followup_note: "Ağrı azaldı", followup_by: "u-2", followup_by_name: "Burak Er", followup_at: "2026-12-25T13:00:00Z", witness_status: "confirmed", witness_user_id: "u-3", witness_name: "Ece Tan" }],
    other_doses: [],
  }],
  voids: [{ medication_id: "med-1", dose_date: "2026-12-24", dose_time: "08:00", kind: "undo", what: "dose", recorded_by: "u-1", recorded_by_name: "Selin Akın", voided_by: "u-1", voided_by_name: "Selin Akın", voided_at: "2026-12-24T05:30:00Z" }],
  conflicts: [],
});
const openChart = async () => {
  fake.state.rpcs.org_facility_mar = () => marAnswer();
  await renderConsole(FACILITY_PATHS.meds);
  fireEvent.click(await screen.findByRole("button", { name: "Sakin çizelgesi" }));
  await screen.findByRole("option", { name: "Ayten Demir" });
  choose("Sakin", "p-1");
  await screen.findByRole("table", { name: "İlaç çizelgesi: günler ve doz saatleri" });
};

describe("names and export", () => {
  it("shows who checked the effect of an as-needed dose and who witnessed it, and stays readable without a name", async () => {
    await openChart();
    expect(screen.getByText(/^Burak Er · /)).toBeTruthy();
    expect(screen.getByText("Ece Tan · Tanık onayladı")).toBeTruthy();
    const bare = parseMar({ ...marAnswer(), medications: [{ ...marAnswer().medications[0], prn: [{ log_id: "l-1", given_at: "2026-12-25T12:00:00Z" }] }] });
    expect(bare?.medications[0]?.prn[0]).toMatchObject({ givenByName: null, followupByName: null, witnessName: null, witnessStatus: null });
  });

  it("downloads the loaded chart as CSV without asking the server: BOM, semicolon, no formula, the notice last", async () => {
    const downloads = captureDownloads();
    await openChart();
    const before = fake.state.calls.length;
    click("CSV indir");
    await waitFor(() => expect(downloads.files).toHaveLength(1));
    /* The short internal id and the range; never the resident's name. */
    expect(downloads.files[0]?.name).toBe("premuri-ilac-kaydi-0d4f6c1e-2026-12-20-2026-12-26.csv");
    const lines = (await downloads.read()).split("\r\n");
    expect(lines[0]).toBe(`${BOM}Sakin;Kayıt türü;Gün;Doz saati;İlaç;Doz;Durum;Planlı saat;Neden;Not;Kaydeden;Kayıt zamanı;Tanık;Geri alan;Geri alınma zamanı;Ek bilgi`);
    expect(lines[1]).toMatch(/^Ayten Demir;Tur dozu;2026-12-25;08:00;Metoprolol;50 mg;Verildi;Evet;;;Selin Akın;/);
    /* A note that starts like a formula is handed over as text; a deleted account still has words. */
    expect(lines[2]).toContain(`"'=HYPERLINK(""http://x"";""y"")";Hesabı silinmiş kişi;`);
    expect(lines[3]).toMatch(/;Kaçırıldı \(tahmini\);Evet;;;;;;;;$/);
    expect(lines[4]).toMatch(/^Ayten Demir;Lüzum hâlinde doz;;;Metoprolol;50 mg;Verildi;Hayır;[^;]*;'\+90 555;Selin Akın;[^;]+;Ece Tan · Tanık onayladı;;;Sınır aşıldı · Etki kontrolü [^;]+: Ağrı azaldı · Burak Er$/);
    expect(lines[5]).toMatch(/^Ayten Demir;Geri alınan kayıt;2026-12-24;08:00;Metoprolol;50 mg;Doz · geri alındı;;;;Selin Akın;;;Selin Akın;/);
    expect(lines.at(-3)).toMatch(/^"""Kaçırıldı"" ve ""Beklenmiyordu"" bir kayıttan okunmaz/);
    expect(lines.at(-2)).toBe(`"${NOTICE}";;;;;;;;;;;;;;;`);
    expect(fake.state.calls).toHaveLength(before);
    expect(fake.callsOf("org_log_export")).toEqual([]);
  });

  it("separates with a comma in English", async () => {
    const downloads = captureDownloads();
    await openChart();
    await i18n.changeLanguage("en");
    click("Download CSV");
    await waitFor(() => expect(downloads.files).toHaveLength(1));
    expect(downloads.files[0]?.name).toBe("premuri-medication-record-0d4f6c1e-2026-12-20-2026-12-26.csv");
    expect((await downloads.read()).split("\r\n")[0]).toBe(`${BOM}Resident,Record type,Day,Dose time,Medication,Dose,State,Planned time,Reason,Note,Recorded by,Recorded at,Witness,Taken back by,Taken back at,More`);
  });

  it("downloads the loaded lines of a controlled register and says when older lines were not loaded", async () => {
    const downloads = captureDownloads();
    const place = { unit_id: "un-1", unit_name: "1. Kat", room_name: "101", bed_label: "A" };
    const count = { count_id: "c-1", counted: 19, expected: 20, status: "confirmed", counted_by: "u-1", counted_by_name: "Selin Akın", witness_user_id: "u-2", witness_name: "Burak Er", created_at: "2026-12-24T08:00:00Z", decided_at: "2026-12-24T08:02:00Z" };
    const med = { medication_id: "9a8b7c6d-1111-4222-8333-444455556666", org_patient_id: "p-1", group_id: "g-1", resident_name: "Ayten Demir", resident_status: "admitted", ...place, name: "Tramadol", dosage: "50 mg", is_archived: false, is_controlled: true, order_status: "active", current_quantity: 18, balance: 20, last_entry_at: null, entries: 2, unwitnessed_entries: 1, is_stock_different: true, has_pending_count: false, last_count: count };
    const entry = (id: number, over: Over = {}) => ({ id, kind: "administer", quantity: 1, balance_after: 20 - id, actor: "u-1", actor_name: "Selin Akın", witness_user_id: "u-2", witness_name: "Burak Er", is_unwitnessed: false, medication_log_id: null, count_id: null, occurred_at: `2026-12-2${id}T10:00:00Z`, ...over });
    fake.state.rpcs.org_facility_controlled_meds = () => ({ facility_id: "f1", is_truncated: false, items: [med] });
    fake.state.rpcs.org_facility_controlled_book = () => ({ medication: { ...med, unit_id: "un-1" }, entries: [entry(3, { is_unwitnessed: true, witness_name: null }), entry(2)], next_before_id: 2, counts: [count] });
    await renderConsole(FACILITY_PATHS.controlled);
    /* The witness of the last count is named in the list. */
    expect(await screen.findByText("Tanık: Burak Er")).toBeTruthy();
    click("Ayten Demir · Tramadol defterini aç");
    const book = await screen.findByRole("region", { name: "Tramadol defteri" });
    await within(book).findByText("Tanıksız");
    const before = fake.state.calls.length;
    fireEvent.click(within(book).getByRole("button", { name: "CSV indir" }));
    await waitFor(() => expect(downloads.files).toHaveLength(1));
    expect(downloads.files[0]?.name).toMatch(/^premuri-kontrollu-defter-9a8b7c6d-\d{4}-\d{2}-\d{2}\.csv$/);
    const lines = (await downloads.read()).split("\r\n");
    expect(lines[0]).toBe(`${BOM}Sakin;İlaç;Doz;Bölüm;Tarih;İşlem;Miktar;Kalan bakiye;Beklenen;Sayım sonucu;Kaydeden;Tanık;Tanıksız;Sonuçlandı`);
    expect(lines[1]).toMatch(/^Ayten Demir;Tramadol;50 mg;Defter satırı;[^;]+;Doz verildi;1;17;;;Selin Akın;;Evet;$/);
    expect(lines[3]).toMatch(/^Ayten Demir;Tramadol;50 mg;Sayım;[^;]+;Sayım;19;;20;Onaylandı;Selin Akın;Burak Er;;[^;]+$/);
    expect(lines.at(-3)).toMatch(/^Bu dosya ekranda yüklü 2 defter satırını içerir; daha eski satırlar yüklenmedi\.|^"Bu dosya ekranda yüklü 2 defter satırını içerir; daha eski satırlar yüklenmedi\."/);
    expect(lines.at(-2)).toBe(`"${NOTICE}";;;;;;;;;;;;;`);
    expect(fake.state.calls).toHaveLength(before);
  });

  it("builds a line for every kind of record and shortens ids without a name", () => {
    const mar = parseMar(marAnswer());
    const words = { kind: (kind: string) => kind, state: (state: string) => state, reason: (code: string) => code, person: (name: string | null) => name ?? "?", witness: (status: string) => status, voidOf: (what: string, kind: string) => `${what}/${kind}`, resolution: () => "-", dateTime: (iso: string) => iso, yes: "y", no: "n", system: "sys", prompted: "p", fromQueue: "q", overLimit: "o", conflicts: (count: number) => String(count), followup: (text: string, at: string) => `${at}:${text}` };
    const rows = mar ? marCsvRows(mar, words) : [];
    expect(rows.map((row) => row[1])).toEqual(["slot", "slot", "slot", "prn", "void"]);
    expect(rows.every((row) => row.length === 16)).toBe(true);
    expect(shortId("0d4f6c1e-aaaa-4bbb-8ccc-123456789abc")).toBe("0d4f6c1e");
  });
});

const band = (id: string, has: boolean) => ({ org_patient_id: `p-${id}`, group_id: `g-${id}`, display_name: "Ayten Demir", birth_year: 1944, status: "admitted", unit_id: "un-1", unit_name: "1. Kat", room_name: "101", bed_label: "A", has_token: has, issued_at: null, issued_by: null, issued_by_name: null, token: null });
const SWITCH = "Doz kaydında bilekliği okutmak zorunlu";
const NOT_READY = "Mobil uygulamada okutma henüz yok; hazır olduğunda açılabilir.";

describe("scan requirement while the mobile app has no scanner", () => {
  it("cannot be turned on, and says why beside the switch", async () => {
    fake.state.rpcs.org_facility_scan_tokens = () => ({ facility_id: "f1", resident_scan_required: false, is_truncated: false, items: [band("1", true)] });
    await renderConsole(FACILITY_PATHS.wristbands);
    const toggle = (await screen.findByRole("switch", { name: SWITCH })) as HTMLButtonElement;
    expect(toggle.disabled).toBe(true);
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(document.getElementById(toggle.getAttribute("aria-describedby") ?? "")?.textContent).toBe(NOT_READY);
    fireEvent.click(toggle);
    expect(screen.queryByText("Bileklik okutmak zorunlu olsun mu?")).toBeNull();
    expect(fake.callsOf("facility_set_resident_scan")).toEqual([]);
    /* Printing and the codes stay as they are. */
    expect((screen.getByRole("button", { name: "Bileklikleri yazdır" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("can still be turned off when it is already on, and warns that doses are blocked", async () => {
    fake.state.rpcs.org_facility_scan_tokens = () => ({ facility_id: "f1", resident_scan_required: true, is_truncated: false, items: [band("1", true)] });
    fake.state.rpcs.facility_set_resident_scan = () => ({ status: "saved", resident_scan_required: false });
    await renderConsole(FACILITY_PATHS.wristbands);
    const toggle = (await screen.findByRole("switch", { name: SWITCH })) as HTMLButtonElement;
    expect(toggle.disabled).toBe(false);
    expect(screen.getByText(/zorunluluk açık kaldıkça personel doz kaydedemez/)).toBeTruthy();
    fireEvent.click(toggle);
    expect(await screen.findByText("Bileklik okutma zorunluluğu kaldırılsın mı?")).toBeTruthy();
    click("Zorunluluğu kaldır");
    await waitFor(() => expect(lastCall("facility_set_resident_scan")).toEqual({ p_facility_id: "f1", p_required: false }));
  });

  it("can be turned on once the scanner is ready", async () => {
    scan.isReady = true;
    fake.state.rpcs.org_facility_scan_tokens = () => ({ facility_id: "f1", resident_scan_required: false, is_truncated: false, items: [band("1", true)] });
    fake.state.rpcs.facility_set_resident_scan = () => ({ status: "saved", resident_scan_required: true });
    await renderConsole(FACILITY_PATHS.wristbands);
    const toggle = (await screen.findByRole("switch", { name: SWITCH })) as HTMLButtonElement;
    expect(toggle.disabled).toBe(false);
    expect(screen.queryByText(NOT_READY)).toBeNull();
    fireEvent.click(toggle);
    click("Okutmayı zorunlu yap");
    await waitFor(() => expect(lastCall("facility_set_resident_scan")).toEqual({ p_facility_id: "f1", p_required: true }));
  });

  it("stays with owner and manager either way", async () => {
    fake.state.rpcs.org_facility_scan_tokens = () => ({ facility_id: "f1", resident_scan_required: true, is_truncated: false, items: [band("1", true)] });
    await renderConsole(FACILITY_PATHS.wristbands, "coordinator");
    expect(((await screen.findByRole("switch", { name: SWITCH })) as HTMLButtonElement).disabled).toBe(true);
  });
});
