import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { seedFacility } from "./facilityRows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
/* Whether the mobile app can scan a wristband (`RESIDENT_SCAN_READY`): each test says which state it is about. */
const scan = vi.hoisted(() => ({ isReady: false }));
vi.mock("../lib/facility/constants", () => ({ get RESIDENT_SCAN_READY() { return scan.isReady; } }));
const { renderConsole, click, type } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/*.tsx"])).map((load) => load()));
const { FACILITY_PATHS } = await import("../routes/facilityPaths");
const { marRangeError, marRows, spanRange } = await import("../lib/facility/mar");
const { validateOrder, draftOf, reviewDayError } = await import("../lib/facility/orderForm");
const { parseMar } = await import("../services/facility/marParse");
const { parseBookPage } = await import("../services/facility/controlled");

type Over = Record<string, unknown>;
const choose = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const lastCall = (name: string) => fake.callsOf(name).at(-1);
const FAZ_B = /^(org_facility_(med_orders|controlled_meds|controlled_book|mar|scan_tokens|round_status)|facility_)/;
const fazBCalls = () => fake.state.calls.filter((call) => FAZ_B.test(call.name));

const place = { unit_id: "un-1", unit_name: "1. Kat", room_name: "101", bed_label: "A" };
const order = (over: Over = {}) => ({
  status: "active", admin_mode: "staff", self_review_due_on: null, prescriber_name: "Dr. Kaya", ordered_on: "2026-12-01", route: "oral", indication: null, starts_on: null, ends_on: null,
  is_prn: false, prn_min_interval_min: null, prn_max_per_day: null, prn_followup_after_min: null, is_controlled: false, requires_witness: false, is_verified: false,
  entered_by: "u-2", entered_by_name: "Ece Tan", entered_at: "2026-12-20T09:00:00Z", verified_by: null, verified_by_name: null, verified_at: null, updated_at: "2026-12-20T09:00:00Z", is_own_entry: false, ...over,
});
const orderItem = (id: string, name: string, itemOrder: unknown, over: Over = {}) => ({
  medication_id: `med-${id}`, org_patient_id: "p-1", group_id: "g-1", resident_name: "Ayten Demir", resident_status: "admitted", ...place,
  name, dosage: "50 mg", intake_note: null, schedule: { times: ["08:00", "20:00:00"] }, start_date: null, end_date: null, current_quantity: 20, order: itemOrder, ...over,
});
const ordersAnswer = (items: unknown[], over: Over = {}) => ({ facility_id: "f1", total: items.length, limit: 50, offset: 0, caller: { role: "owner", can_edit_orders: true }, items, extra_field: 1, ...over });

beforeEach(() => {
  fake = createFake();
  seedFacility(fake);
  scan.isReady = false;
});
afterEach(cleanup);

describe("mode off", () => {
  it("asks for nothing of Faz B and shows no entry in the rail", async () => {
    seedFacility(fake, null);
    await renderConsole(FACILITY_PATHS.orders);
    await waitFor(() => expect(fake.state.reads).toContain("organizations"));
    await waitFor(() => expect(document.querySelector(".pc-loading, [aria-busy='true']")).toBeNull());
    expect(fazBCalls()).toEqual([]);
    expect(screen.queryByRole("link", { name: "İstemler" })).toBeNull();
  });
});

describe("orders", () => {
  it("lists medications with missing and unverified orders, and offers the verification only to a second person", async () => {
    fake.state.rpcs.org_facility_med_orders = () => ordersAnswer([orderItem("1", "Metoprolol", null), orderItem("2", "Ramipril", order()), orderItem("3", "Aspirin", order({ is_own_entry: true })), orderItem("4", "Tramadol", order({ is_verified: true, is_controlled: true, requires_witness: true, verified_by_name: "Ece Tan", verified_at: "2026-12-21T09:00:00Z" }))]);
    await renderConsole(FACILITY_PATHS.orders);
    expect(await screen.findByText("Metoprolol")).toBeTruthy();
    expect(screen.getByText("İstem eksik")).toBeTruthy();
    expect(screen.getAllByText("Doğrulama bekliyor")).toHaveLength(2);
    expect(screen.getByText("Kontrollü", { selector: ".pc-tag" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /istemini doğrula$/ })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Ayten Demir · Metoprolol için istem gir" })).toBeTruthy();
    expect(screen.getByText("Bu kayıt, mevzuatın öngördüğü ilaç takip defterinin yerine geçmez.")).toBeTruthy();
    expect(lastCall("org_facility_med_orders")).toEqual({ p_facility_id: "f1", p_unit_id: null, p_org_patient_id: null, p_filter: "all", p_limit: 50, p_offset: 0 });
    expect(fake.callsOf("org_facility_med_orders")).toHaveLength(1);
  });

  it("verifies through a confirmation and reads the list again", async () => {
    fake.state.rpcs.org_facility_med_orders = () => ordersAnswer([orderItem("2", "Ramipril", order())]);
    fake.state.rpcs.facility_order_verify = () => ({ status: "verified" });
    await renderConsole(FACILITY_PATHS.orders);
    await screen.findByText("Ramipril");
    click("Ayten Demir · Ramipril istemini doğrula");
    click("İstemi doğrula");
    await waitFor(() => expect(lastCall("facility_order_verify")).toEqual({ p_medication_id: "med-2" }));
    await waitFor(() => expect(fake.callsOf("org_facility_med_orders")).toHaveLength(2));
  });

  it("checks the form, then sends the whole order", async () => {
    fake.state.rpcs.org_facility_med_orders = () => ordersAnswer([orderItem("1", "Metoprolol", null)]);
    fake.state.rpcs.facility_order_save = () => ({ status: "saved", is_new: true, is_verified: false });
    await renderConsole(FACILITY_PATHS.orders);
    await screen.findByText("Metoprolol");
    click("Ayten Demir · Metoprolol için istem gir");
    type("İstemi veren hekim", "Dr. Kaya");
    type("Başlangıç tarihi", "2026-12-10");
    type("Bitiş tarihi", "2026-12-01");
    click("İstemi kaydet");
    expect(await screen.findByText("Bitiş tarihi başlangıçtan önce olamaz.")).toBeTruthy();
    expect(fake.callsOf("facility_order_save")).toEqual([]);
    type("Bitiş tarihi", "2026-12-31");
    click("İstemi kaydet");
    await waitFor(() => expect(lastCall("facility_order_save")).toEqual({
      p_medication_id: "med-1",
      p_order: { prescriber_name: "Dr. Kaya", ordered_on: null, route: null, indication: null, starts_on: "2026-12-10", ends_on: "2026-12-31", is_prn: false, prn_min_interval_min: null, prn_max_per_day: null, prn_followup_after_min: null, is_controlled: false, requires_witness: false },
    }));
  });

  it("says what the server refuses, in the dialog", async () => {
    fake.state.rpcs.org_facility_med_orders = () => ordersAnswer([orderItem("2", "Ramipril", order())]);
    fake.state.rpcs.facility_order_set_mode = () => { throw new DbError("ORDER_SELF_NOT_ALLOWED"); };
    await renderConsole(FACILITY_PATHS.orders);
    await screen.findByText("Ramipril");
    click(/isteminin durumunu ve kipini değiştir$/);
    choose("İlacı kim verir", "self");
    click("Değişikliği kaydet");
    expect(await screen.findByText("Bu alan gerekli.")).toBeTruthy();
    expect(fake.callsOf("facility_order_set_mode")).toEqual([]);
    type("Yeniden değerlendirme günü", "2027-03-01");
    click("Değişikliği kaydet");
    expect(await screen.findByText(/"kendisi alır" kipine alınamaz/)).toBeTruthy();
    expect(lastCall("facility_order_set_mode")).toEqual({ p_medication_id: "med-2", p_mode: "self", p_self_review_due_on: "2027-03-01" });
    expect(fake.callsOf("facility_order_set_status")).toEqual([]);
  });

  it("shows the list without write actions to a caller without the order capability", async () => {
    fake.state.rpcs.org_facility_med_orders = () => ordersAnswer([orderItem("1", "Metoprolol", null)], { caller: { role: "owner", can_edit_orders: false } });
    await renderConsole(FACILITY_PATHS.orders);
    await screen.findByText("Metoprolol");
    expect(screen.getByText(/ilaç istemi yetkinliği gerekir/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /istem gir$/ })).toBeNull();
  });

  it("asks again from the first page when a filter changes, and pages by offset", async () => {
    const many = Array.from({ length: 50 }, (_, index) => orderItem(String(index), `İlaç ${index}`, null));
    fake.state.rpcs.org_facility_med_orders = () => ordersAnswer(many, { total: 120 });
    await renderConsole(FACILITY_PATHS.orders);
    await screen.findByText("İlaç 0");
    expect(screen.getByText("1–50 / 120")).toBeTruthy();
    click("Sonraki sayfa");
    await waitFor(() => expect(lastCall("org_facility_med_orders")).toMatchObject({ p_offset: 50 }));
    choose("Göster", "unverified");
    await waitFor(() => expect(lastCall("org_facility_med_orders")).toMatchObject({ p_filter: "unverified", p_offset: 0 }));
  });

  it.each([["ORG_CONSENT_REQUIRED"], ["NOT_ALLOWED"]])("shows the text of %s where the list would be, with a way to try again", async (code) => {
    fake.state.rpcs.org_facility_med_orders = () => { throw new DbError(code); };
    await renderConsole(FACILITY_PATHS.orders);
    expect(await screen.findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
    expect(document.querySelector(".pc-skeleton")).toBeNull();
  });

  it("keeps the facility pages when the server has no Faz B function yet", async () => {
    await renderConsole(FACILITY_PATHS.orders);
    expect(await screen.findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
    expect(screen.getByText("Tesis", { selector: ".pc-rail__heading" })).toBeTruthy();
  });

  it("says that the demo organisation is read only", async () => {
    fake.state.rpcs.org_facility_med_orders = () => ordersAnswer([orderItem("2", "Ramipril", order())]);
    fake.state.rpcs.facility_order_verify = () => { throw new DbError("ORG_DEMO_READ_ONLY"); };
    await renderConsole(FACILITY_PATHS.orders);
    await screen.findByText("Ramipril");
    click("Ayten Demir · Ramipril istemini doğrula");
    click("İstemi doğrula");
    await waitFor(() => expect(within(screen.getByRole("dialog")).getByRole("alert")).toBeTruthy());
  });
});

const controlledMed = (over: Over = {}) => ({
  medication_id: "med-4", org_patient_id: "p-1", group_id: "g-1", resident_name: "Ayten Demir", resident_status: "admitted", ...place, name: "Tramadol", dosage: "50 mg", is_archived: false, is_controlled: true,
  order_status: "active", current_quantity: 18, balance: 20, last_entry_at: "2026-12-25T10:00:00Z", entries: 3, unwitnessed_entries: 1, is_stock_different: true, has_pending_count: false,
  last_count: { count_id: "c-1", counted: 19, expected: 20, status: "confirmed", counted_by: "u-1", counted_by_name: "Selin Akın", witness_user_id: "u-2", witness_name: "Burak Er", created_at: "2026-12-24T08:00:00Z", decided_at: "2026-12-24T08:02:00Z" }, ...over,
});
const bookEntry = (id: number, over: Over = {}) => ({ id, kind: "administer", quantity: 1, balance_after: 20 - id, actor: "u-1", actor_name: "Selin Akın", witness_user_id: "u-2", witness_name: "Burak Er", is_unwitnessed: false, medication_log_id: null, count_id: null, occurred_at: `2026-12-2${id}T10:00:00Z`, ...over });
const bookAnswer = (entries: unknown[], next: number | null) => ({ medication: { medication_id: "med-4", name: "Tramadol", dosage: "50 mg", org_patient_id: "p-1", group_id: "g-1", resident_name: "Ayten Demir", unit_id: "un-1", is_controlled: true, order_status: "active", current_quantity: 18, balance: 20 }, entries, next_before_id: next, counts: [] });

describe("controlled register", () => {
  it("shows the book against the stock in words and pages the book by key", async () => {
    fake.state.rpcs.org_facility_controlled_meds = () => ({ facility_id: "f1", is_truncated: false, items: [controlledMed()] });
    fake.state.rpcs.org_facility_controlled_book = ({ p_before_id }) => (p_before_id ? bookAnswer([bookEntry(1)], null) : bookAnswer([bookEntry(3, { is_unwitnessed: true }), bookEntry(2)], 2));
    await renderConsole(FACILITY_PATHS.controlled);
    expect(await screen.findByText("Fark −2")).toBeTruthy();
    expect(screen.getByText("1 tanıksız kayıt")).toBeTruthy();
    expect(screen.getByText("Sayılan 19 · beklenen 20")).toBeTruthy();
    expect(fake.callsOf("org_facility_controlled_book")).toEqual([]);
    click("Ayten Demir · Tramadol defterini aç");
    const book = await screen.findByRole("region", { name: "Tramadol defteri" });
    expect(await within(book).findByText("Tanıksız")).toBeTruthy();
    expect(lastCall("org_facility_controlled_book")).toEqual({ p_medication_id: "med-4", p_before_id: null, p_limit: 100 });
    fireEvent.click(within(book).getByRole("button", { name: "Daha eski kayıtları yükle" }));
    await waitFor(() => expect(lastCall("org_facility_controlled_book")).toEqual({ p_medication_id: "med-4", p_before_id: 2, p_limit: 100 }));
    expect(await within(book).findByText("Defterin tamamı gösteriliyor: 3 kayıt.")).toBeTruthy();
    /* Read only: nothing on the page writes to the register. */
    expect(fake.state.calls.filter((call) => /^facility_controlled/.test(call.name))).toEqual([]);
  });

  it.each([
    [[controlledMed()], "1 ilaçta defter ile stok uyuşmuyor. Tabloda “Fark” yazan satırı açıp defteri kontrol edin."],
    [[controlledMed(), controlledMed({ medication_id: "med-5", name: "Morfin" }), controlledMed({ medication_id: "med-6", name: "Fentanil", current_quantity: 20, is_stock_different: false })], "2 ilaçta defter ile stok uyuşmuyor. Tabloda “Fark” yazan satırları açıp defteri kontrol edin."],
  ])("warns above the table when book and stock differ", async (items, text) => {
    fake.state.rpcs.org_facility_controlled_meds = () => ({ facility_id: "f1", is_truncated: false, items });
    await renderConsole(FACILITY_PATHS.controlled);
    const notice = await screen.findByText(text);
    expect(notice.closest(".pc-notice--warning")?.getAttribute("role")).toBe("status");
  });

  it("says nothing above the table when every book matches its stock", async () => {
    fake.state.rpcs.org_facility_controlled_meds = () => ({ facility_id: "f1", is_truncated: false, items: [controlledMed({ current_quantity: 20, is_stock_different: false })] });
    await renderConsole(FACILITY_PATHS.controlled);
    expect(await screen.findByText("Uyuşuyor")).toBeTruthy();
    expect(document.querySelector(".pc-notice--warning")).toBeNull();
  });

  it("refuses a book with a line it cannot read", () => {
    expect(parseBookPage(bookAnswer([bookEntry(2), { id: 1, kind: "stolen" }], null))).toBeNull();
    expect(parseBookPage(bookAnswer([bookEntry(2)], null))?.entries).toHaveLength(1);
  });
});

const slot = (time: string, state: string, over: Over = {}) => ({ dose_time: time, state, is_planned: true, is_prompted: false, log_id: null, exception_id: null, decline_id: null, reason_code: null, note: null, postponed_until: null, recorded_by: null, recorded_by_name: null, recorded_at: null, client_recorded_at: null, witness_status: null, witness_user_id: null, witness_name: null, conflicts: 0, ...over });
const totals = { planned: 4, given: 1, declined: 1, not_given_reasoned: 0, postponed: 0, missed: 1, pending: 1, not_expected: 0, unplanned: 0, prn: 1, other_doses: 0, voids: 0, conflicts: 0 };
const marAnswer = (over: Over = {}) => ({
  org_patient_id: "p-1", group_id: "g-1", display_name: "Ayten Demir", birth_year: 1944, status: "admitted", ...place, from: "2026-12-20", to: "2026-12-26", today: "2026-12-26", timezone: "Europe/Istanbul", round_grace_min: 60, totals,
  medications: [{
    medication_id: "med-1", name: "Metoprolol", dosage: "50 mg", intake_note: null, is_archived: false, is_deleted: false, order: { status: "active", admin_mode: "staff", is_prn: false, is_controlled: false, requires_witness: false, is_verified: true, route: "oral", starts_on: null, ends_on: null },
    days: [
      { day: "2026-12-25", slots: [slot("08:00", "given", { recorded_by_name: "Selin Akın", recorded_at: "2026-12-25T05:04:00Z" }), slot("20:00", "declined", { reason_code: "refused", note: "İstemedi", recorded_by_name: "Burak Er", recorded_at: "2026-12-25T17:10:00Z" })] },
      { day: "2026-12-26", slots: [slot("08:00", "missed"), slot("20:00", "pending")] },
    ],
    prn: [{ log_id: "l-9", given_at: "2026-12-25T12:00:00Z", given_by: "u-1", given_by_name: "Selin Akın", reason_code: "pain", note: null, is_over_limit: true, followup_due_at: "2026-12-25T13:00:00Z", followup_note: null, followup_by: null, followup_by_name: null, followup_at: null, witness_status: null, witness_user_id: null, witness_name: null }],
    other_doses: [],
  }],
  voids: [], conflicts: [], ...over,
});

describe("medication chart", () => {
  it("asks only once a resident is chosen, for the last seven days, and names every cell without colour", async () => {
    fake.state.rpcs.org_facility_mar = () => marAnswer();
    await renderConsole(FACILITY_PATHS.meds);
    fireEvent.click(await screen.findByRole("button", { name: "Sakin çizelgesi" }));
    expect(await screen.findByText("Bir sakin seçin")).toBeTruthy();
    expect(fake.callsOf("org_facility_mar")).toEqual([]);
    await screen.findByRole("option", { name: "Ayten Demir" });
    choose("Sakin", "p-1");
    const grid = await screen.findByRole("table", { name: "İlaç çizelgesi: günler ve doz saatleri" });
    const call = lastCall("org_facility_mar") as { p_org_patient_id: string; p_from: string; p_to: string };
    expect(call.p_org_patient_id).toBe("p-1");
    expect(marRangeError({ from: call.p_from, to: call.p_to }, call.p_to)).toBeNull();
    expect(Date.parse(call.p_to) - Date.parse(call.p_from)).toBe(6 * 86_400_000);
    expect(within(grid).getAllByRole("button")).toHaveLength(4);
    expect(within(grid).getByRole("button", { name: /^Verildi, .*08:00, Selin Akın$/ })).toBeTruthy();
    expect(within(grid).getByRole("button", { name: /^Kaçırıldı \(tahmini\), / })).toBeTruthy();
    expect(grid.querySelectorAll("svg[data-state]")).toHaveLength(4);
    /* Legend: the nine states, and the note that two of them are estimates. */
    expect(document.querySelectorAll(".pc-mar__legend svg[data-state]")).toHaveLength(9);
    expect(screen.getAllByText(/ilacın bugünkü saatlerinden ve istemin bugünkü durumundan hesaplanan tahminlerdir/).length).toBeGreaterThan(0);
    fireEvent.click(within(grid).getByRole("button", { name: /^Almadı, / }));
    expect(await screen.findByText("Reddetti")).toBeTruthy();
    expect(screen.getByText("İstemedi")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Lüzum hâlinde verilen dozlar" })).toBeTruthy();
    expect(screen.getByText("Sınır aşıldı")).toBeTruthy();
    expect(screen.getByText("Kaçırıldı (tahmini)", { selector: "dt" })).toBeTruthy();
    /* The page prints and hands over a CSV made in the browser (`facilityRounds.test.tsx`); no PDF, no export menu. */
    expect(screen.getByRole("button", { name: "CSV indir" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /PDF|Dışa aktar/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Yazdır" })).toBeTruthy();
  });

  it("does not ask for a range the server would refuse", async () => {
    fake.state.rpcs.org_facility_mar = () => marAnswer();
    await renderConsole(FACILITY_PATHS.meds);
    fireEvent.click(await screen.findByRole("button", { name: "Sakin çizelgesi" }));
    await screen.findByText("Bir sakin seçin");
    await screen.findByRole("option", { name: "Ayten Demir" });
    choose("Sakin", "p-1");
    await screen.findByRole("table", { name: "İlaç çizelgesi: günler ve doz saatleri" });
    type("Başlangıç", "2026-10-01");
    click("Göster");
    expect(await screen.findByText("En çok 31 günlük bir aralık seçin.")).toBeTruthy();
    expect(fake.callsOf("org_facility_mar")).toHaveLength(1);
  });

  it("keeps the rules of the range and the rows in one place", () => {
    expect(spanRange("2026-12-26", "7")).toEqual({ from: "2026-12-20", to: "2026-12-26" });
    expect(marRangeError({ from: "2026-11-26", to: "2026-12-26" }, "2026-12-26")).toBeNull();
    expect(marRangeError({ from: "2026-11-25", to: "2026-12-26" }, "2026-12-26")).toBe("tooLong");
    expect(marRangeError({ from: "2026-12-26", to: "2026-12-28" }, "2026-12-26")).toBe("future");
    expect(marRangeError({ from: "2026-12-27", to: "2026-12-26" }, "2026-12-26")).toBe("order");
    const parsed = parseMar(marAnswer());
    expect(parsed?.medications[0] ? marRows(parsed.medications[0]).map((row) => row.doseTime) : null).toEqual(["08:00", "20:00"]);
    /* A slot the console cannot read fails the chart: no silent gap. */
    expect(parseMar(marAnswer({ medications: [{ medication_id: "med-1", name: "Metoprolol", days: [{ day: "2026-12-25", slots: [slot("08:00", "sold")] }] }] }))).toBeNull();
  });
});

describe("order form rules", () => {
  it("forces a witness on a controlled order and drops as-needed limits of a planned one", () => {
    const value = validateOrder({ ...draftOf(null), isControlled: true, prnMaxPerDay: "3" }).value;
    expect(value).toMatchObject({ isControlled: true, requiresWitness: true, prnMaxPerDay: null });
    expect(validateOrder({ ...draftOf(null), isPrn: true, prnMinIntervalMin: "5" }).errors).toEqual({ prnMinIntervalMin: "numberRange" });
    expect(reviewDayError("2026-12-26", "2026-12-26")).toBe("reviewRange");
    expect(reviewDayError("2027-12-27", "2026-12-26")).toBeNull();
    expect(reviewDayError("2027-12-28", "2026-12-26")).toBe("reviewRange");
  });
});

const band = (id: string, name: string, has: boolean) => ({ org_patient_id: `p-${id}`, group_id: `g-${id}`, display_name: name, birth_year: 1944, status: "admitted", ...place, has_token: has, issued_at: has ? "2026-12-20T09:00:00Z" : null, issued_by: null, issued_by_name: has ? "Ece Tan" : null, token: has ? "a".repeat(64) : null });

describe("wristbands", () => {
  it("lists without asking for the tokens, shows none, and warns before the scan becomes required (scanner ready)", async () => {
    scan.isReady = true;
    fake.state.rpcs.org_facility_scan_tokens = () => ({ facility_id: "f1", resident_scan_required: false, is_truncated: false, items: [band("1", "Ayten Demir", true), band("2", "Zehra Kılıç", false)] });
    fake.state.rpcs.facility_set_resident_scan = () => ({ status: "saved", resident_scan_required: true });
    await renderConsole(FACILITY_PATHS.wristbands);
    expect(await screen.findByText("Kodu var")).toBeTruthy();
    expect(screen.getByText("Kodu yok")).toBeTruthy();
    expect(document.body.textContent).not.toContain("a".repeat(64));
    /* The hint under the switch leads to the print view; the list itself never carries a code. */
    expect(screen.getByRole("button", { name: "Yazdırma görünümünü aç" })).toBeTruthy();
    fireEvent.click(screen.getByRole("switch", { name: "Doz kaydında bilekliği okutmak zorunlu" }));
    expect(await screen.findByText("Bu listede 1 sakinin bileklik kodu yok.")).toBeTruthy();
    click("Okutmayı zorunlu yap");
    await waitFor(() => expect(lastCall("facility_set_resident_scan")).toEqual({ p_facility_id: "f1", p_required: true }));
    expect(fake.callsOf("org_facility_scan_tokens").every((args) => (args as { p_with_tokens: boolean }).p_with_tokens === false)).toBe(true);
    expect(fake.callsOf("facility_resident_token")).toEqual([]);
  });

  it("leaves the setting to owner and manager", async () => {
    fake.state.rpcs.org_facility_scan_tokens = () => ({ facility_id: "f1", resident_scan_required: true, is_truncated: false, items: [band("1", "Ayten Demir", true)] });
    await renderConsole(FACILITY_PATHS.wristbands, "coordinator");
    await screen.findByText("Kodu var");
    expect((screen.getByRole("switch") as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("handover", () => {
  it("reads the notes of the first unit, open tasks first, and who has not read them; it writes nothing", async () => {
    fake.state.rpcs.facility_handover_data = () => ({
      unit_id: "un-1", acked_through: null, unread: 0,
      notes: [
        { id: "n-1", org_patient_id: null, resident_name: null, category: "equipment", priority: "normal", body: "Asansör bakımda.", is_open_task: false, closed_at: null, closed_by: null, author: "u-1", author_name: "Selin Akın", created_at: "2026-12-26T06:00:00Z" },
        { id: "n-2", org_patient_id: "p-1", resident_name: "Ayten Demir", category: "health", priority: "high", body: "Gece ateşi ölçülecek.", is_open_task: true, closed_at: null, closed_by: null, author: "u-2", author_name: "Burak Er", created_at: "2026-12-25T20:00:00Z" },
      ],
      auto: [{ kind: "postponed_dose", org_patient_id: "p-1", group_id: "g-1", resident_name: "Ayten Demir", medication_id: "med-1", medication_name: "Metoprolol", dose_time: "20:00", due_at: null, status: "open" }],
      sessions: [{ user_id: "u-1", display_name: "Selin Akın", started_at: "2026-12-26T05:00:00Z", acked_through: null }],
    });
    await renderConsole(FACILITY_PATHS.handover);
    expect(await screen.findByText("Gece ateşi ölçülecek.")).toBeTruthy();
    const notes = [...document.querySelectorAll(".pc-handover__note")].map((note) => note.querySelector(".pc-handover__body")?.textContent);
    expect(notes).toEqual(["Gece ateşi ölçülecek.", "Asansör bakımda."]);
    expect(screen.getByText("Okumadı")).toBeTruthy();
    expect(screen.getByText("Ertelenen doz")).toBeTruthy();
    expect(lastCall("facility_handover_data")).toEqual({ p_unit_id: "un-1" });
    expect(fake.state.calls.filter((call) => /^facility_handover_(add|close|ack)$/.test(call.name))).toEqual([]);
  });
});

describe("the rail", () => {
  it("offers the Faz B pages to every console role while the mode is on", async () => {
    fake.state.rpcs.org_facility_med_orders = () => ordersAnswer([]);
    await renderConsole(FACILITY_PATHS.orders, "coordinator");
    await screen.findByText("Henüz ilaç yok");
    for (const name of ["İlaç çizelgesi", "İstemler", "Kontrollü ilaçlar", "Devir", "Bileklikler"]) expect(screen.getAllByRole("link", { name }).length).toBeGreaterThan(0);
  });
});
