import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { facilityRow, residentRow, seedFacility } from "./facilityRows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/*.tsx"])).map((load) => load()));
const { FACILITY_PATHS, FACILITY_PAGES, facilityMenuFor } = await import("../routes/facilityPaths");

const last = (name: string) => fake.callsOf(name).at(-1);
const visitor = (over: Record<string, unknown> = {}) => ({ id: "v1", org_patient_id: "p-1", resident_name: "Ayten Demir", unit_id: "un-1", unit_name: "1. Kat", room_name: "101", visitor_name: "Murat Demir", relation: "Oğlu", checked_in_at: "2026-12-27T10:00:00Z", checked_out_at: null, is_auto_closed: false, is_open: true, ...over });
const visitors = (items: unknown[]) => ({ day: "2026-12-27", today: "2026-12-27", timezone: "Europe/Istanbul", is_truncated: false, items });
const incident = (over: Record<string, unknown> = {}) => ({ id: "i1", occurred_at: "2026-12-20T09:00:00Z", kind: "fall", severity: "moderate", status: "open", unit_id: "un-1", unit_name: "1. Kat", org_patient_id: "p-1", resident_name: "Ayten Demir", place_code: "room", notified: ["family"], reporter_name: "Selin Akın", source: "mobile", update_count: 1, ...over });
const incidents = (items: unknown[]) => ({ facility_id: "f1", from: "2026-11-28", to: "2026-12-27", timezone: "Europe/Istanbul", items, next_cursor: null });
const detail = (over: Record<string, unknown> = {}) => ({ ...incident(), place_note: null, description: "Yatağından kalkarken düştü.", action_taken: "Buz uygulandı.", created_at: "2026-12-20T09:05:00Z", closed_at: null, closed_by_name: null, can_close: true, updates: [{ id: "u1", kind: "note", body: "Gözlem altında.", notified: [], actor_name: "Ece Tan", created_at: "2026-12-20T10:00:00Z" }], ...over });
const counts = (over: Record<string, unknown> = {}) => ({ planned: 3, done: 2, partial: 0, refused: 0, not_done: 0, ...over });
const careDay = (residents: unknown[]) => ({ facility_id: "f1", day: "2026-12-27", today: "2026-12-27", timezone: "Europe/Istanbul", units: [{ unit_id: "un-1", unit_name: "1. Kat", residents }] });
const careResident = { org_patient_id: "p-1", display_name: "Ayten Demir", room_name: "101", bed_label: "A", status: "admitted", categories: { nutrition: counts(), hygiene: counts({ planned: 0, done: 0 }), mobilization: counts({ refused: 1 }), fluid: counts({ total_ml: 900, target_ml: 1500 }) }, logs: [{ id: "l1", category: "nutrition", plan_item_id: null, title: "Kahvaltı", outcome: "partial", meal: "breakfast", amount_ml: null, note: "Yarısını yedi.", recorded_at: "2026-12-27T06:30:00Z", recorder_name: "Selin Akın", is_voided: false }] };
const unitMar = () => ({ facility_id: "f1", unit_id: "un-1", unit_name: "1. Kat", day: "2026-12-27", today: "2026-12-27", timezone: "Europe/Istanbul", round_times: ["08:00:00"], round_grace_min: 60, is_truncated: false, residents: [{ org_patient_id: "p-1", display_name: "Ayten Demir", room_name: "101", bed_label: "A", status: "admitted", medications: [{ medication_id: "md1", name: "Metformin", dosage: "500 mg", order: { route: "oral", is_prn: false, is_controlled: false }, slots: [{ dose_time: "08:00:00", state: "given", given_at: "2026-12-27T05:05:00Z", given_by_name: "Selin Akın", reason_code: null }], prn: [] }] }] });

beforeEach(() => {
  fake = createFake();
  seedFacility(fake);
});
afterEach(cleanup);

describe("the new facility pages in the menu", () => {
  it("opens incidents, care and visitors to every console role, and keeps the print view out of the menu", () => {
    for (const role of ["owner", "manager", "coordinator"] as const) {
      const ids = facilityMenuFor(role).map((item) => item.id);
      expect(ids).toEqual(expect.arrayContaining(["incidents", "care", "visitors"]));
      expect(ids).not.toContain("medsPrint");
    }
    expect(FACILITY_PAGES.find((page) => page.id === "medsPrint")?.path).toBe("/console/meds/print");
  });
});

describe("/console/visitors", () => {
  it("lists the visitors of the day and records an exit", async () => {
    fake.state.rpcs.org_facility_visitors = () => visitors([visitor(), visitor({ id: "v2", visitor_name: "Elif Kılıç", relation: null, is_open: false, is_auto_closed: true })]);
    fake.state.rpcs.org_visitor_check_out = () => ({ status: "closed", checked_out_at: "2026-12-27T11:00:00Z" });
    await renderConsole(FACILITY_PATHS.visitors, "coordinator");
    expect(await screen.findByRole("rowheader", { name: /Murat Demir/ })).toBeTruthy();
    expect(screen.getByText("İçeride")).toBeTruthy();
    expect(screen.getByText("Çıkış kaydı yok")).toBeTruthy();
    expect(last("org_facility_visitors")).toEqual({ p_facility_id: "f1", p_day: null, p_unit_id: null, p_open_only: false });
    fireEvent.click(screen.getByRole("button", { name: "Çıkış" }));
    await waitFor(() => expect(last("org_visitor_check_out")).toEqual({ p_visit_id: "v1" }));
    await waitFor(() => expect(fake.callsOf("org_facility_visitors").length).toBe(2));
  });

  it("asks who is inside without a day", async () => {
    fake.state.rpcs.org_facility_visitors = () => visitors([]);
    await renderConsole(FACILITY_PATHS.visitors);
    expect(await screen.findByText("Bu gün için ziyaretçi kaydı yok.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "İçeridekiler" }));
    expect(await screen.findByText("Şu anda içeride ziyaretçi yok.")).toBeTruthy();
    expect(last("org_facility_visitors")).toEqual({ p_facility_id: "f1", p_day: null, p_unit_id: null, p_open_only: true });
    expect((screen.getByLabelText("Gün") as HTMLInputElement).disabled).toBe(true);
  });

  it("records an entry for a typed visitor", async () => {
    fake.state.rpcs.org_facility_visitors = () => visitors([]);
    fake.state.rpcs.org_visitor_check_in = () => ({ status: "recorded", id: "v9", checked_in_at: "2026-12-27T10:00:00Z" });
    await renderConsole(FACILITY_PATHS.visitors);
    fireEvent.click(await screen.findByRole("button", { name: "Ziyaretçi girişi" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Ziyaretçi girişi" }));
    fireEvent.click(dialog.getByRole("button", { name: "Girişi kaydet" }));
    expect(await dialog.findByText("Bu alan gerekli.")).toBeTruthy();
    await waitFor(() => expect((dialog.getByLabelText("Sakin") as HTMLSelectElement).options.length).toBe(2));
    fireEvent.change(dialog.getByLabelText("Sakin"), { target: { value: "p-1" } });
    fireEvent.change(dialog.getByLabelText("Ziyaretçinin adı soyadı"), { target: { value: "Murat Demir" } });
    fireEvent.click(dialog.getByRole("button", { name: "Girişi kaydet" }));
    await waitFor(() => expect(last("org_visitor_check_in")).toEqual({ p_org_patient_id: "p-1", p_visitor_name: "Murat Demir", p_relation: null, p_contact_id: null }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("shows the server's refusal with a retry, and a server without the feature as not opened yet", async () => {
    fake.state.rpcs.org_facility_visitors = () => { throw new DbError("NOT_ALLOWED"); };
    const first = await renderConsole(FACILITY_PATHS.visitors);
    expect(await screen.findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
    first.unmount();
    delete fake.state.rpcs.org_facility_visitors;
    await renderConsole(FACILITY_PATHS.visitors);
    expect(await screen.findByText("Bu özellik henüz bu kurumda açılmadı.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ziyaretçiler" })).toBeTruthy();
  });
});

describe("/console/incidents", () => {
  it("lists incidents and keeps the monthly report for owner and manager", async () => {
    fake.state.rpcs.org_facility_incidents = () => incidents([incident()]);
    const view = await renderConsole(FACILITY_PATHS.incidents, "coordinator");
    const row = within((await screen.findByRole("rowheader", { name: /Ayten Demir/ })).closest("tr") as HTMLElement);
    expect(row.getByText("Düşme")).toBeTruthy();
    expect(row.getByText("Orta")).toBeTruthy();
    expect(row.getByText("Açık")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Olay kaydet" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aylık rapor" })).toBeNull();
    view.unmount();
    await renderConsole(FACILITY_PATHS.incidents, "manager");
    expect(await screen.findByRole("button", { name: "Aylık rapor" })).toBeTruthy();
  });

  it("says when there is none, and filters by the address the alerts page uses", async () => {
    fake.state.rpcs.org_facility_incidents = () => incidents([]);
    await renderConsole(`${FACILITY_PATHS.incidents}?status=open`);
    expect(await screen.findByText("Bu aralıkta olay kaydı yok.")).toBeTruthy();
    expect(last("org_facility_incidents")).toMatchObject({ p_status: "open", p_kind: null, p_cursor: null });
  });

  it("opens an incident by its address, with what was added, and closes it with a note", async () => {
    fake.state.rpcs.org_facility_incidents = () => incidents([incident()]);
    fake.state.rpcs.org_incident_detail = () => detail();
    fake.state.rpcs.org_incident_close = () => ({ status: "closed" });
    await renderConsole(`${FACILITY_PATHS.incidents}?id=i1`, "manager");
    const dialog = within(await screen.findByRole("dialog", { name: "Olay: Ayten Demir" }));
    expect(dialog.getByText("Yatağından kalkarken düştü.")).toBeTruthy();
    expect(dialog.getByText("Gözlem altında.")).toBeTruthy();
    expect(last("org_incident_detail")).toEqual({ p_incident_id: "i1" });
    fireEvent.click(dialog.getByRole("button", { name: "Olayı kapat" }));
    const closing = within(await screen.findByRole("dialog", { name: "Olayı kapat" }));
    fireEvent.click(closing.getByRole("button", { name: "Olayı kapat" }));
    expect(await closing.findByText("Bu alan gerekli.")).toBeTruthy();
    fireEvent.change(closing.getByLabelText("Kapanış notu"), { target: { value: "Aile bilgilendirildi." } });
    fireEvent.click(closing.getByRole("button", { name: "Olayı kapat" }));
    await waitFor(() => expect(last("org_incident_close")).toEqual({ p_incident_id: "i1", p_note: "Aile bilgilendirildi." }));
  });

  it("offers no closing to who may not close, and no form on a closed incident", async () => {
    fake.state.rpcs.org_facility_incidents = () => incidents([incident()]);
    fake.state.rpcs.org_incident_detail = () => detail({ can_close: false });
    const view = await renderConsole(`${FACILITY_PATHS.incidents}?id=i1`, "coordinator");
    const dialog = within(await screen.findByRole("dialog", { name: "Olay: Ayten Demir" }));
    expect(dialog.getByRole("button", { name: "Ek bilgiyi kaydet" })).toBeTruthy();
    expect(dialog.queryByRole("button", { name: "Olayı kapat" })).toBeNull();
    view.unmount();
    fake.state.rpcs.org_incident_detail = () => detail({ status: "closed", closed_at: "2026-12-21T09:00:00Z", closed_by_name: "Deniz Ak" });
    await renderConsole(`${FACILITY_PATHS.incidents}?id=i1`, "owner");
    const closed = within(await screen.findByRole("dialog", { name: "Olay: Ayten Demir" }));
    expect(await closed.findByText(/Olayı Deniz Ak kapattı/)).toBeTruthy();
    expect(closed.queryByRole("button", { name: "Ek bilgiyi kaydet" })).toBeNull();
  });

  it("records an incident with the required fields", async () => {
    fake.state.rpcs.org_facility_incidents = () => incidents([]);
    fake.state.rpcs.org_incident_save = () => ({ status: "recorded", id: "i9" });
    fake.state.rpcs.org_incident_detail = () => detail({ id: "i9" });
    await renderConsole(FACILITY_PATHS.incidents);
    fireEvent.click(await screen.findByRole("button", { name: "Olay kaydet" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Olay kaydet" }));
    fireEvent.click(dialog.getByRole("button", { name: "Olayı kaydet" }));
    expect((await dialog.findAllByText("Bu alan gerekli.")).length).toBe(5);
    expect(fake.callsOf("org_incident_save")).toHaveLength(0);
    await waitFor(() => expect((dialog.getByLabelText("Sakin") as HTMLSelectElement).options.length).toBeGreaterThan(1));
    fireEvent.change(dialog.getByLabelText("Sakin"), { target: { value: "p-1" } });
    fireEvent.change(dialog.getByLabelText("Tür"), { target: { value: "fall" } });
    fireEvent.change(dialog.getByLabelText("Önem"), { target: { value: "severe" } });
    fireEvent.change(dialog.getByLabelText("Yer"), { target: { value: "bathroom" } });
    fireEvent.change(dialog.getByLabelText("Ne oldu?"), { target: { value: "Banyoda kaydı." } });
    fireEvent.click(dialog.getByLabelText("Hekim"));
    fireEvent.click(dialog.getByRole("button", { name: "Olayı kaydet" }));
    await waitFor(() => expect(fake.callsOf("org_incident_save")).toHaveLength(1));
    expect(last("org_incident_save")).toMatchObject({ p_org_patient_id: "p-1", p_incident: { kind: "fall", severity: "severe", place_code: "bathroom", description: "Banyoda kaydı.", notified: ["doctor"] } });
  });

  it("asks the monthly report only from its button and prints it without descriptions", async () => {
    fake.state.rpcs.org_facility_incidents = () => incidents([incident()]);
    fake.state.rpcs.org_facility_incident_report = () => ({ month: "2026-12-01", timezone: "Europe/Istanbul", generated_at: "2026-12-27T12:00:00Z", is_truncated: false, units: [{ unit_id: "un-1", unit_name: "1. Kat" }], table: [{ kind: "fall", unit_id: "un-1", count: 1, severe_count: 0 }], rows: [{ ...incident(), place_note: null, action_taken: "Buz uygulandı." }] });
    await renderConsole(FACILITY_PATHS.incidents, "owner");
    fireEvent.click(await screen.findByRole("button", { name: "Aylık rapor" }));
    expect(fake.callsOf("org_facility_incident_report")).toHaveLength(0);
    fireEvent.click(await screen.findByRole("button", { name: "Yazdır / PDF" }));
    expect(await screen.findByRole("heading", { name: /Olay raporu/ })).toBeTruthy();
    expect(last("org_facility_incident_report")).toMatchObject({ p_facility_id: "f1", p_format: "pdf" });
    expect(screen.getByText("Buz uygulandı.")).toBeTruthy();
    expect(screen.queryByText("Yatağından kalkarken düştü.")).toBeNull();
  });
});

describe("/console/care", () => {
  it("shows done over planned per category, the fluid in millilitres, and what was refused", async () => {
    fake.state.rpcs.org_facility_care_day = () => careDay([careResident]);
    await renderConsole(FACILITY_PATHS.care, "coordinator");
    const row = within((await screen.findByRole("rowheader", { name: /Ayten Demir/ })).closest("tr") as HTMLElement);
    expect(row.getAllByText("2 / 3").length).toBe(2);
    expect(row.getByText("900 / 1500 ml")).toBeTruthy();
    expect(row.getByText("Plan yok")).toBeTruthy();
    expect(row.getByText("1 yapılmadı")).toBeTruthy();
    expect(last("org_facility_care_day")).toEqual({ p_facility_id: "f1", p_unit_id: null, p_day: null });
  });

  it("opens the records of the day, and the plan without buttons for who may not edit", async () => {
    fake.state.rpcs.org_facility_care_day = () => careDay([careResident]);
    fake.state.rpcs.org_care_plan = () => ({ org_patient_id: "p-1", can_edit: false, items: [{ id: "ci1", category: "fluid", title: "Su", times_per_day: 6, target_ml: 1500, note: null, is_active: true, archived_at: null }] });
    await renderConsole(FACILITY_PATHS.care, "coordinator");
    fireEvent.click(await screen.findByRole("button", { name: "Ayrıntı" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Bakım: Ayten Demir" }));
    expect(dialog.getByText("Yarısını yedi.")).toBeTruthy();
    expect(dialog.getByText("Kısmen yapıldı")).toBeTruthy();
    expect(fake.callsOf("org_care_plan")).toHaveLength(0);
    fireEvent.click(dialog.getByRole("button", { name: "Bakım planı" }));
    expect(await dialog.findByText("Su")).toBeTruthy();
    expect(dialog.queryByRole("button", { name: "Kalem ekle" })).toBeNull();
    expect(dialog.queryByRole("button", { name: "Arşivle" })).toBeNull();
  });

  it("lets who may edit add a plan item", async () => {
    fake.state.rpcs.org_facility_care_day = () => careDay([careResident]);
    fake.state.rpcs.org_care_plan = () => ({ org_patient_id: "p-1", can_edit: true, items: [] });
    fake.state.rpcs.org_care_plan_item_save = () => ({ status: "saved", id: "ci2", is_new: true });
    await renderConsole(FACILITY_PATHS.care, "manager");
    fireEvent.click(await screen.findByRole("button", { name: "Ayrıntı" }));
    fireEvent.click(await screen.findByRole("button", { name: "Bakım planı" }));
    fireEvent.click(await screen.findByRole("button", { name: "Kalem ekle" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Bakım planı kalemi ekle" }));
    fireEvent.change(dialog.getByLabelText("Kategori"), { target: { value: "hygiene" } });
    fireEvent.change(dialog.getByLabelText("Başlık"), { target: { value: "Banyo" } });
    fireEvent.click(dialog.getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(last("org_care_plan_item_save")).toEqual({ p_org_patient_id: "p-1", p_item_id: null, p_item: { category: "hygiene", title: "Banyo", times_per_day: 1 } }));
  });

  it("says when nobody is listed, and shows an error with a retry", async () => {
    fake.state.rpcs.org_facility_care_day = () => careDay([]);
    const view = await renderConsole(FACILITY_PATHS.care);
    expect(await screen.findByText("Bu gün için gösterilecek sakin yok.")).toBeTruthy();
    view.unmount();
    fake.state.rpcs.org_facility_care_day = () => { throw new DbError("NOT_ALLOWED"); };
    await renderConsole(FACILITY_PATHS.care);
    expect(await screen.findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
  });
});

describe("/console/meds/print", () => {
  it("wants a unit", async () => {
    await renderConsole(FACILITY_PATHS.medsPrint);
    expect(await screen.findByText("Çizelgesini yazdırmak için ilaç çizelgesinden bir birim seçin.")).toBeTruthy();
    expect(fake.callsOf("org_facility_unit_mar")).toHaveLength(0);
  });

  it("draws the chart with the line that it is not the official book, and prints as an export", async () => {
    fake.state.rpcs.org_facility_unit_mar = () => unitMar();
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    const { client } = await renderConsole(`${FACILITY_PATHS.medsPrint}?unit=un-1&day=2026-12-27`, "coordinator");
    expect(await screen.findByRole("heading", { name: "1. Kat ilaç çizelgesi" })).toBeTruthy();
    expect(screen.getByRole("rowheader", { name: /Metformin/ })).toBeTruthy();
    expect(screen.getByText(/Verildi/)).toBeTruthy();
    expect(screen.getAllByText(/Bu çıktı resmî ilaç defterinin yerine geçmez\./).length).toBe(2);
    expect(last("org_facility_unit_mar")).toEqual({ p_facility_id: "f1", p_unit_id: "un-1", p_day: "2026-12-27", p_format: "view" });
    /* Kept for the open view only: nothing stays in the cache after it. */
    expect(client.getQueryCache().findAll({ queryKey: ["pc", "org", "o1", "facility", "unit-mar"] })[0]?.options.gcTime).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Yazdır" }));
    await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
    expect(last("org_facility_unit_mar")).toMatchObject({ p_format: "pdf" });
    print.mockRestore();
  });
});

describe("expected return on the residents list", () => {
  it("shows when a resident on leave is expected, and a late return as late", async () => {
    fake.state.rpcs.org_facility_residents = () => [residentRow("1", "Ayten Demir", ["1", "A", "1", "101"], { status: "on_leave" }), residentRow("2", "Zehra Kılıç", ["2", "B", "1", "101"], { status: "in_hospital" }), residentRow("3", "Fatma Er", ["3", "A", "2", "102"])];
    fake.state.tables.org_resident_events = [
      { org_patient_id: "p-1", kind: "leave_out", expected_return_at: "2020-01-02T09:00:00Z", occurred_at: "2020-01-01T09:00:00Z" },
      { org_patient_id: "p-2", kind: "hospital_out", expected_return_at: "2099-01-02T09:00:00Z", occurred_at: "2026-12-26T09:00:00Z" },
    ];
    await renderConsole(FACILITY_PATHS.residents);
    expect(await screen.findByText(/^Dönüş gecikti: /)).toBeTruthy();
    expect(screen.getByText(/^Dönüş: /)).toBeTruthy();
  });

  it("offers the date with a leave only, and refuses a past one", async () => {
    fake.state.rpcs.org_resident_set_status = ({ p_status }) => ({ status: "ok", resident_status: p_status });
    await renderConsole(FACILITY_PATHS.residents);
    fireEvent.click(await screen.findByRole("button", { name: "Ayten Demir" }));
    fireEvent.click(await screen.findByRole("button", { name: "Durumu değiştir" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Ayten Demir: durumu değiştir" }));
    expect(dialog.queryByLabelText("Beklenen dönüş (isteğe bağlı)")).toBeNull();
    fireEvent.change(dialog.getByLabelText("Yeni durum"), { target: { value: "on_leave" } });
    fireEvent.change(dialog.getByLabelText("Beklenen dönüş (isteğe bağlı)"), { target: { value: "2020-01-01T10:00" } });
    fireEvent.click(dialog.getByRole("button", { name: "Durumu değiştir" }));
    expect(await dialog.findByText("Şimdiden sonraki bir zaman seçin.")).toBeTruthy();
    expect(fake.callsOf("org_resident_set_status")).toHaveLength(0);
    const soon = new Date(Date.now() + 86_400_000);
    fireEvent.change(dialog.getByLabelText("Beklenen dönüş (isteğe bağlı)"), { target: { value: new Date(soon.getTime() - soon.getTimezoneOffset() * 60_000).toISOString().slice(0, 16) } });
    fireEvent.click(dialog.getByRole("button", { name: "Durumu değiştir" }));
    await waitFor(() => expect(fake.callsOf("org_resident_set_status")).toHaveLength(1));
    expect(typeof (last("org_resident_set_status") as Record<string, unknown>).p_expected_return_at).toBe("string");
  });
});

describe("family summary settings", () => {
  it("saves the facility's switch and hour, and says what is needed first", async () => {
    fake.state.tables.org_facilities = [facilityRow({ family_summary_enabled: false, family_summary_time: "19:00:00" })];
    fake.state.rpcs.facility_set_family_summary = () => ({ status: "ok", family_summary_enabled: true, family_summary_time: "20:30" });
    await renderConsole(FACILITY_PATHS.settings, "owner");
    const card = within((await screen.findByRole("heading", { name: "Aileye günlük özet" })).closest("section") as HTMLElement);
    expect(await card.findByText(/avukat onayı/)).toBeTruthy();
    fireEvent.click(card.getByRole("switch", { name: "Yakınlara günlük özet bildirimi gönder" }));
    fireEvent.change(card.getByLabelText("Gönderim saati"), { target: { value: "23:00" } });
    fireEvent.click(card.getByRole("button", { name: "Kaydet" }));
    expect(await card.findByText("12:00 ile 22:00 arasında bir saat seçin.")).toBeTruthy();
    fireEvent.change(card.getByLabelText("Gönderim saati"), { target: { value: "20:30" } });
    fireEvent.click(card.getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(last("facility_set_family_summary")).toEqual({ p_facility_id: "f1", p_enabled: true, p_time: "20:30" }));
  });

  it("keeps the resident's switch passive while the facility's is off", async () => {
    fake.state.tables.org_facilities = [facilityRow({ family_summary_enabled: false, family_summary_time: "19:00:00" })];
    fake.state.tables.org_residents = [{ org_patient_id: "p-1", family_summary_on: false }];
    const view = await renderConsole(FACILITY_PATHS.residents, "owner");
    fireEvent.click(await screen.findByRole("button", { name: "Ayten Demir" }));
    const off = await screen.findByRole("switch", { name: "Bu sakinin yakınlarına günlük özet gönder" });
    expect((off as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Tesis ayarlarında günlük özet kapalı.")).toBeTruthy();
    view.unmount();
    fake.state.tables.org_facilities = [facilityRow({ family_summary_enabled: true, family_summary_time: "19:00:00" })];
    fake.state.rpcs.org_resident_set_family_summary = () => ({ status: "ok", family_summary_on: true });
    await renderConsole(FACILITY_PATHS.residents, "manager");
    fireEvent.click(await screen.findByRole("button", { name: "Ayten Demir" }));
    const on = await screen.findByRole("switch", { name: "Bu sakinin yakınlarına günlük özet gönder" });
    expect((on as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(on);
    await waitFor(() => expect(last("org_resident_set_family_summary")).toEqual({ p_org_patient_id: "p-1", p_on: true }));
  });

  it("draws no resident switch on a server without the columns", async () => {
    await renderConsole(FACILITY_PATHS.residents, "owner");
    fireEvent.click(await screen.findByRole("button", { name: "Ayten Demir" }));
    expect(await screen.findByRole("button", { name: "Durumu değiştir" })).toBeTruthy();
    expect(screen.queryByRole("switch", { name: "Bu sakinin yakınlarına günlük özet gönder" })).toBeNull();
  });
});
