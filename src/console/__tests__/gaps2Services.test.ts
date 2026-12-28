import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const visitors = await import("../services/facility/visitors");
const incidents = await import("../services/facility/incidents");
const care = await import("../services/facility/care");
const family = await import("../services/facility/familySummary");
const unitMar = await import("../services/facility/unitMar");
const residents = await import("../services/facility/residents");
const visitTasks = await import("../services/visitTasks");
const dayRoute = await import("../services/dayRoute");
const reports = await import("../services/reports");
const { isMissingFunction } = await import("../services/facility/call");

const last = (name: string) => fake.callsOf(name).at(-1);
const counts = (over: Record<string, unknown> = {}) => ({ planned: 3, done: 1, partial: 1, refused: 0, not_done: 0, ...over });
const incidentRow = (over: Record<string, unknown> = {}) => ({ id: "i1", occurred_at: "2026-12-20T09:00:00Z", kind: "fall", severity: "moderate", status: "open", unit_id: "un-1", unit_name: "1. Kat", org_patient_id: "p-1", resident_name: "Ayten Demir", place_code: "room", notified: ["family"], reporter_name: "Selin Akın", source: "mobile", update_count: 2, ...over });

beforeEach(() => {
  fake = createFake();
});

describe("visitor log (§12.2)", () => {
  it("asks the list with the four parameters and maps a row", async () => {
    fake.state.rpcs.org_facility_visitors = () => ({ day: "2026-12-27", today: "2026-12-27", timezone: "Europe/Istanbul", is_truncated: false, items: [{ id: "v1", org_patient_id: "p-1", resident_name: "Ayten Demir", unit_id: "un-1", unit_name: "1. Kat", room_name: "101", visitor_name: "Murat Demir", relation: "Oğlu", checked_in_at: "2026-12-27T10:00:00Z", checked_out_at: null, is_auto_closed: false, is_open: true }] });
    const result = await visitors.fetchVisitors("f1", { day: null, unitId: "un-1", isOpenOnly: true });
    expect(last("org_facility_visitors")).toEqual({ p_facility_id: "f1", p_day: null, p_unit_id: "un-1", p_open_only: true });
    expect(result).toEqual({ ok: true, data: { day: "2026-12-27", today: "2026-12-27", timeZone: "Europe/Istanbul", isTruncated: false, items: [{ id: "v1", orgPatientId: "p-1", residentName: "Ayten Demir", unitId: "un-1", unitName: "1. Kat", roomName: "101", visitorName: "Murat Demir", relation: "Oğlu", checkedInAt: "2026-12-27T10:00:00Z", checkedOutAt: null, isAutoClosed: false, isOpen: true, source: null, recordedByName: null }] } });
  });

  it("refuses a list with a row it cannot read, and sends entry and exit as the contract names them", async () => {
    expect(visitors.parseVisitorList({ today: "2026-12-27", timezone: "UTC", items: [{ id: "v1" }] })).toBeNull();
    fake.state.rpcs.org_visitor_check_in = () => ({ status: "recorded", id: "v2", checked_in_at: "2026-12-27T10:00:00Z" });
    fake.state.rpcs.org_visitor_check_out = () => ({ status: "closed", checked_out_at: "2026-12-27T11:00:00Z" });
    expect((await visitors.checkInVisitor("p-1", { contactId: null, visitorName: "Murat Demir", relation: null })).ok).toBe(true);
    expect(last("org_visitor_check_in")).toEqual({ p_org_patient_id: "p-1", p_visitor_name: "Murat Demir", p_relation: null, p_contact_id: null });
    expect((await visitors.checkOutVisitor("v2")).ok).toBe(true);
    expect(last("org_visitor_check_out")).toEqual({ p_visit_id: "v2" });
  });

  it("answers a server without the function as a missing function, not as the end of facility mode", async () => {
    const result = await visitors.fetchVisitors("f1", { day: null, unitId: null, isOpenOnly: false });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(isMissingFunction(result.error)).toBe(true);
  });
});

describe("incidents (§12.3)", () => {
  it("pages the list with the cursor and maps a row", async () => {
    fake.state.rpcs.org_facility_incidents = ({ p_cursor }) => ({ facility_id: "f1", from: "2026-12-01", to: "2026-12-27", timezone: "Europe/Istanbul", items: [incidentRow()], next_cursor: p_cursor ? null : "c1" });
    const query = { from: "2026-12-01", to: "2026-12-27", unitId: null, kind: "fall" as const, status: null };
    const first = await incidents.fetchIncidents("f1", query, null);
    expect(last("org_facility_incidents")).toEqual({ p_facility_id: "f1", p_from: "2026-12-01", p_to: "2026-12-27", p_unit_id: null, p_kind: "fall", p_status: null, p_limit: 100, p_cursor: null });
    expect(first.ok && first.data.nextCursor).toBe("c1");
    expect(first.ok && first.data.items[0]).toMatchObject({ id: "i1", kind: "fall", severity: "moderate", status: "open", residentName: "Ayten Demir", placeCode: "room", notified: ["family"], updateCount: 2 });
    const second = await incidents.fetchIncidents("f1", query, "c1");
    expect(second.ok && second.data.nextCursor).toBeNull();
  });

  it("sends only the keys the server knows and leaves empty optional fields out", () => {
    const base = { kind: "fall", severity: "minor", occurredAt: "2026-12-27T08:00:00.000Z", placeCode: "room", placeNote: null, description: "Yatağından kalkarken düştü.", actionTaken: null, notified: [] } as const;
    expect(incidents.incidentPayload(base)).toEqual({ kind: "fall", severity: "minor", occurred_at: "2026-12-27T08:00:00.000Z", place_code: "room", description: "Yatağından kalkarken düştü." });
    expect(incidents.incidentPayload({ ...base, placeNote: "102", actionTaken: "Hekim arandı.", notified: ["doctor"] })).toMatchObject({ place_note: "102", action_taken: "Hekim arandı.", notified: ["doctor"] });
  });

  it("saves, updates and closes with the contract's parameters, and keeps INCIDENT_CLOSED as its own code", async () => {
    fake.state.rpcs.org_incident_save = () => ({ status: "recorded", id: "i9" });
    fake.state.rpcs.org_incident_add_update = () => { throw new DbError("INCIDENT_CLOSED"); };
    fake.state.rpcs.org_incident_close = () => ({ status: "closed" });
    const saved = await incidents.saveIncident("p-1", { kind: "other", severity: "minor", occurredAt: "2026-12-27T08:00:00.000Z", placeCode: "garden", placeNote: null, description: "Not", actionTaken: null, notified: [] });
    expect(saved).toEqual({ ok: true, data: "i9" });
    expect(Object.keys(last("org_incident_save") ?? {})).toEqual(["p_org_patient_id", "p_incident"]);
    const update = await incidents.addIncidentUpdate("i9", "Aile arandı.", ["family"]);
    expect(last("org_incident_add_update")).toEqual({ p_incident_id: "i9", p_body: "Aile arandı.", p_notified: ["family"] });
    expect(update.ok ? null : update.error.messageKey).toBe("facility.errors.INCIDENT_CLOSED");
    expect((await incidents.closeIncident("i9", "Tamamlandı.")).ok).toBe(true);
    expect(last("org_incident_close")).toEqual({ p_incident_id: "i9", p_note: "Tamamlandı." });
  });

  it("reads the detail with its updates and refuses one without a description", () => {
    const detail = { ...incidentRow(), place_note: null, description: "Düştü.", action_taken: null, created_at: "2026-12-20T09:05:00Z", closed_at: null, closed_by_name: null, can_close: true, updates: [{ id: "u1", kind: "note", body: "Gözlem altında.", notified: [], actor_name: "Ece Tan", created_at: "2026-12-20T10:00:00Z" }] };
    expect(incidents.parseIncidentDetail(detail)).toMatchObject({ id: "i1", description: "Düştü.", canClose: true, updates: [{ id: "u1", kind: "note", body: "Gözlem altında.", actorName: "Ece Tan" }] });
    expect(incidents.parseIncidentDetail({ ...detail, description: null })).toBeNull();
  });

  it("asks the monthly report by format and refuses a count it cannot read", async () => {
    const report = { month: "2026-12-01", timezone: "Europe/Istanbul", generated_at: "2026-12-27T12:00:00Z", is_truncated: false, units: [{ unit_id: "un-1", unit_name: "1. Kat" }], table: [{ kind: "fall", unit_id: "un-1", count: 2, severe_count: 1 }], rows: [{ ...incidentRow(), place_note: null, action_taken: "Buz uygulandı." }] };
    fake.state.rpcs.org_facility_incident_report = () => report;
    const result = await incidents.fetchIncidentReport("f1", "2026-12-01", "csv");
    expect(last("org_facility_incident_report")).toEqual({ p_facility_id: "f1", p_month: "2026-12-01", p_format: "csv" });
    expect(result.ok && result.data.table).toEqual([{ kind: "fall", unitId: "un-1", count: 2, severeCount: 1 }]);
    expect(result.ok && result.data.rows[0]).toMatchObject({ actionTaken: "Buz uygulandı." });
    expect(incidents.parseIncidentReport({ ...report, table: [{ kind: "fall", unit_id: "un-1", count: null, severe_count: 0 }] })).toBeNull();
  });
});

describe("care plan and care day (§12.4)", () => {
  const day = { facility_id: "f1", day: "2026-12-27", today: "2026-12-27", timezone: "Europe/Istanbul", units: [{ unit_id: "un-1", unit_name: "1. Kat", residents: [{ org_patient_id: "p-1", display_name: "Ayten Demir", room_name: "101", bed_label: "A", status: "admitted", categories: { nutrition: counts(), hygiene: counts(), mobilization: counts(), fluid: counts({ total_ml: 900, target_ml: 1500 }) }, logs: [{ id: "l1", category: "nutrition", plan_item_id: "ci1", title: "Kahvaltı", outcome: "partial", meal: "breakfast", amount_ml: null, note: "Yarısını yedi.", recorded_at: "2026-12-27T06:30:00Z", recorder_name: "Selin Akın", is_voided: false }] }] }] };
  it("flattens the units into residents and reads the counts", async () => {
    fake.state.rpcs.org_facility_care_day = () => day;
    const result = await care.fetchCareDay("f1", null, null);
    expect(last("org_facility_care_day")).toEqual({ p_facility_id: "f1", p_unit_id: null, p_day: null });
    expect(result.ok && result.data.residents).toHaveLength(1);
    expect(result.ok && result.data.residents[0]).toMatchObject({ orgPatientId: "p-1", unitId: "un-1", unitName: "1. Kat", categories: { fluid: { totalMl: 900, targetMl: 1500, planned: 3 }, nutrition: { done: 1, partial: 1, notDone: 0 } }, logs: [{ id: "l1", outcome: "partial", meal: "breakfast", note: "Yarısını yedi." }] });
  });

  it("refuses a day with a category it cannot count", () => {
    const [unit] = day.units;
    const [resident] = unit?.residents ?? [];
    const { hygiene: _hygiene, ...categories } = resident?.categories ?? { hygiene: null };
    expect(care.parseCareDay({ ...day, units: [{ ...unit, residents: [{ ...resident, categories }] }] })).toBeNull();
  });

  it("reads the plan, and sends target_ml with a fluid item only", async () => {
    fake.state.rpcs.org_care_plan = () => ({ org_patient_id: "p-1", can_edit: true, items: [{ id: "ci1", category: "fluid", title: "Su", times_per_day: 6, target_ml: 1500, note: null, is_active: true, archived_at: null, updated_at: "2026-12-01T00:00:00Z" }] });
    fake.state.rpcs.org_care_plan_item_save = () => ({ status: "saved", id: "ci2", is_new: true });
    fake.state.rpcs.org_care_plan_item_archive = () => ({ status: "archived" });
    const plan = await care.fetchCarePlan("p-1");
    expect(plan).toEqual({ ok: true, data: { orgPatientId: "p-1", canEdit: true, items: [{ id: "ci1", category: "fluid", title: "Su", timesPerDay: 6, targetMl: 1500, note: null, isActive: true, archivedAt: null }] } });
    expect(care.carePlanPayload({ category: "hygiene", title: "Banyo", timesPerDay: 1, targetMl: 500, note: null })).toEqual({ category: "hygiene", title: "Banyo", times_per_day: 1 });
    expect(care.carePlanPayload({ category: "fluid", title: "Su", timesPerDay: 6, targetMl: 1500, note: "Ilık" })).toEqual({ category: "fluid", title: "Su", times_per_day: 6, target_ml: 1500, note: "Ilık" });
    expect(await care.saveCarePlanItem("p-1", null, { category: "hygiene", title: "Banyo", timesPerDay: 1, targetMl: null, note: null })).toEqual({ ok: true, data: "ci2" });
    expect(last("org_care_plan_item_save")).toEqual({ p_org_patient_id: "p-1", p_item_id: null, p_item: { category: "hygiene", title: "Banyo", times_per_day: 1 } });
    expect((await care.archiveCarePlanItem("ci1")).ok).toBe(true);
    expect(last("org_care_plan_item_archive")).toEqual({ p_item_id: "ci1" });
  });
});

describe("family summary (§12.5)", () => {
  it("reads the facility's and the resident's switch and writes both through the functions", async () => {
    fake.state.tables.org_facilities = [{ id: "f1", family_summary_enabled: true, family_summary_time: "19:30:00" }];
    fake.state.tables.org_residents = [{ org_patient_id: "p-1", family_summary_on: false }];
    fake.state.rpcs.facility_set_family_summary = () => ({ status: "ok", family_summary_enabled: false, family_summary_time: "20:00" });
    fake.state.rpcs.org_resident_set_family_summary = () => ({ status: "ok", family_summary_on: true });
    expect(await family.fetchFamilySummarySettings("f1")).toEqual({ ok: true, data: { isEnabled: true, time: "19:30" } });
    expect(await family.fetchResidentFamilySummary("p-1")).toEqual({ ok: true, data: false });
    expect((await family.setFacilityFamilySummary("f1", false, "20:00")).ok).toBe(true);
    expect(last("facility_set_family_summary")).toEqual({ p_facility_id: "f1", p_enabled: false, p_time: "20:00" });
    expect((await family.setResidentFamilySummary("p-1", true)).ok).toBe(true);
    expect(last("org_resident_set_family_summary")).toEqual({ p_org_patient_id: "p-1", p_on: true });
  });

  it("refuses a facility row without the columns", async () => {
    fake.state.tables.org_facilities = [{ id: "f1" }];
    expect((await family.fetchFamilySummarySettings("f1")).ok).toBe(false);
  });
});

describe("unit chart of a day (§12.6)", () => {
  it("asks by format and maps residents, medications and slots", async () => {
    fake.state.rpcs.org_facility_unit_mar = () => ({ facility_id: "f1", unit_id: "un-1", unit_name: "1. Kat", day: "2026-12-27", today: "2026-12-27", timezone: "Europe/Istanbul", round_times: ["08:00:00", "20:00:00"], round_grace_min: 60, is_truncated: false, residents: [{ org_patient_id: "p-1", display_name: "Ayten Demir", room_name: "101", bed_label: "A", status: "admitted", medications: [{ medication_id: "md1", name: "Metformin", dosage: "500 mg", order: { route: "oral", is_prn: false, is_controlled: true, is_verified: true, status: "active", admin_mode: "staff" }, slots: [{ dose_time: "08:00:00", state: "given", given_at: "2026-12-27T05:05:00Z", given_by_name: "Selin Akın", reason_code: null, witness_status: null }], prn: [] }] }] });
    const result = await unitMar.fetchUnitMar("f1", "un-1", "2026-12-27", "pdf");
    expect(last("org_facility_unit_mar")).toEqual({ p_facility_id: "f1", p_unit_id: "un-1", p_day: "2026-12-27", p_format: "pdf" });
    expect(result.ok && result.data).toMatchObject({ unitName: "1. Kat", roundTimes: ["08:00", "20:00"], residents: [{ displayName: "Ayten Demir", medications: [{ name: "Metformin", isControlled: true, isPrn: false, slots: [{ doseTime: "08:00", state: "given", givenByName: "Selin Akın" }] }] }] });
  });

  it("refuses a slot whose state it does not know", () => {
    expect(unitMar.parseUnitMar({ unit_id: "un-1", unit_name: "1. Kat", day: "2026-12-27", today: "2026-12-27", round_times: [], residents: [{ org_patient_id: "p-1", display_name: "A", status: "admitted", medications: [{ medication_id: "m", name: "X", order: null, slots: [{ dose_time: "08:00", state: "eaten" }], prn: [] }] }] })).toBeNull();
  });
});

describe("expected return (§12.1)", () => {
  it("sends the fourth parameter only with a date", async () => {
    fake.state.rpcs.org_resident_set_status = ({ p_status }) => ({ status: "ok", resident_status: p_status });
    await residents.setResidentStatus("p-1", "on_leave", null);
    expect(last("org_resident_set_status")).toEqual({ p_org_patient_id: "p-1", p_status: "on_leave", p_note: null });
    await residents.setResidentStatus("p-1", "on_leave", null, "2027-01-02T09:00:00.000Z");
    expect(last("org_resident_set_status")).toEqual({ p_org_patient_id: "p-1", p_status: "on_leave", p_note: null, p_expected_return_at: "2027-01-02T09:00:00.000Z" });
  });

  it("takes the newest out-event of the kind the status says, and no date from an older one", () => {
    const away = new Map([["p-1", "on_leave"], ["p-2", "in_hospital"], ["p-3", "on_leave"]] as const);
    const rows = [
      { org_patient_id: "p-1", kind: "hospital_out", expected_return_at: "2027-01-09T09:00:00Z" },
      { org_patient_id: "p-1", kind: "leave_out", expected_return_at: "2027-01-02T09:00:00Z" },
      { org_patient_id: "p-1", kind: "leave_out", expected_return_at: "2026-11-02T09:00:00Z" },
      { org_patient_id: "p-2", kind: "hospital_out", expected_return_at: null },
      { org_patient_id: "p-2", kind: "hospital_out", expected_return_at: "2026-10-01T09:00:00Z" },
    ];
    expect([...residents.expectedReturns(rows, away)]).toEqual([["p-1", "2027-01-02T09:00:00Z"]]);
  });
});

describe("home care: visit tasks, day route, service statement (§12.8–§12.10)", () => {
  it("reads and writes the task template and the marks of a visit", async () => {
    fake.state.rpcs.org_visit_tasks = () => ({ org_patient_id: "op1", items: [{ id: "t1", title: "Tansiyon ölç", sort: 0, is_active: true }] });
    fake.state.rpcs.org_visit_task_save = () => ({ status: "saved", id: "t2", is_new: true });
    fake.state.rpcs.org_visit_task_archive = () => ({ status: "archived" });
    fake.state.rpcs.org_visit_task_marks = () => ({ visit_id: "v1", items: [{ template_id: "t1", title: "Tansiyon ölç", status: "skipped", skip_reason_code: "refused", marked_at: "2026-12-27T09:00:00Z" }], unmarked: [{ template_id: "t2", title: "Yürüyüş" }] });
    expect(await visitTasks.fetchVisitTasks("op1")).toEqual({ ok: true, data: [{ id: "t1", title: "Tansiyon ölç", sort: 0, isActive: true }] });
    expect((await visitTasks.saveVisitTask("op1", null, "Yürüyüş", 1)).ok).toBe(true);
    expect(last("org_visit_task_save")).toEqual({ p_org_patient_id: "op1", p_task_id: null, p_title: "Yürüyüş", p_sort: 1 });
    expect((await visitTasks.archiveVisitTask("t1")).ok).toBe(true);
    expect(last("org_visit_task_archive")).toEqual({ p_task_id: "t1" });
    expect(await visitTasks.fetchVisitTaskMarks("v1")).toEqual({ ok: true, data: { visitId: "v1", items: [{ templateId: "t1", title: "Tansiyon ölç", status: "skipped", skipReason: "refused", markedAt: "2026-12-27T09:00:00Z" }], unmarked: [{ templateId: "t2", title: "Yürüyüş" }] } });
    expect(last("org_visit_task_marks")).toEqual({ p_visit_id: "v1" });
  });

  it("reads the day route with its bands and never a coordinate", async () => {
    fake.state.rpcs.console_day_route = () => ({ day: "2026-12-28", timezone: "Europe/Istanbul", caregivers: [{ user_id: "u1", name: "Selin Akın", stops: [{ shift_id: "s1", group_id: "g1", patient_display_name: "Ayşe Yılmaz", area_label: "Kadıköy", starts_at: "2026-12-28T06:00:00Z", ends_at: "2026-12-28T08:00:00Z", has_geo: true, leg: null }, { shift_id: "s2", group_id: "g2", patient_display_name: "Mehmet Kaya", area_label: null, starts_at: "2026-12-28T08:10:00Z", ends_at: "2026-12-28T10:00:00Z", has_geo: false, leg: { km_band: "5_10", gap_minutes: 10, is_tight: true } }] }] });
    const result = await dayRoute.fetchDayRoute("o1", "2026-12-28", null);
    expect(last("console_day_route")).toEqual({ p_org_id: "o1", p_day: "2026-12-28", p_caregiver_user_id: null });
    expect(result.ok && result.data.caregivers[0]?.stops[1]).toEqual({ shiftId: "s2", groupId: "g2", patientName: "Mehmet Kaya", areaLabel: null, startsAt: "2026-12-28T08:10:00Z", endsAt: "2026-12-28T10:00:00Z", hasGeo: false, leg: { kmBand: "5_10", gapMinutes: 10, isTight: true } });
    expect(result.ok && result.data.caregivers[0]?.stops[0]?.leg).toBeNull();
  });

  const statement = { month: "2026-12-01", timezone: "Europe/Istanbul", generated_at: "2026-12-27T12:00:00Z", is_truncated: false, totals: { patients: 1, visit_count: 1, visit_minutes: 90, auto_closed_count: 0 }, rows: [{ org_patient_id: "op1", group_id: "g1", patient_display_name: "Ayşe Yılmaz", external_ref: "D-1", visit_count: 1, visit_minutes: 90, auto_closed_count: 0, corrected_count: 1, visits: [{ visit_id: "v1", day: "2026-12-03", check_in_at: "2026-12-03T06:00:00Z", check_out_at: "2026-12-03T07:30:00Z", minutes: 90, caregiver_name: "Selin Akın", status: "completed", is_corrected: true }] }] };
  it("asks the statement by month, format and patient", async () => {
    fake.state.rpcs.console_service_statement = () => statement;
    const result = await reports.fetchServiceStatement("o1", "2026-12-01", "pdf", "g1");
    expect(last("console_service_statement")).toEqual({ p_org_id: "o1", p_month: "2026-12-01", p_format: "pdf", p_group_id: "g1" });
    expect(result.ok && result.data.totals).toEqual({ patients: 1, visitCount: 1, visitMinutes: 90, autoClosedCount: 0 });
    expect(result.ok && result.data.rows[0]?.visits[0]).toMatchObject({ minutes: 90, status: "completed", isCorrected: true });
  });

  it("refuses a statement with a missing number anywhere", () => {
    expect(reports.parseServiceStatement({ ...statement, totals: { ...statement.totals, visit_minutes: null } })).toBeNull();
    expect(reports.parseServiceStatement({ ...statement, rows: [{ ...statement.rows[0], corrected_count: undefined }] })).toBeNull();
    expect(reports.parseServiceStatement({ ...statement, rows: [{ ...statement.rows[0], visits: [{ ...statement.rows[0]?.visits[0], minutes: "90" }] }] })).toBeNull();
  });

  /* The contract test covers `services/facility`; the home-care functions of gaps plan 2 are checked here the same way. */
  it("calls the home-care functions with the parameters the migrations declare", async () => {
    const dir = resolve(process.cwd(), "../premuri/supabase/migrations");
    const sql = ["20270205000001_visit_tasks.sql", "20270205000002_service_statement.sql", "20270205000003_day_route.sql"].map((name) => readFileSync(resolve(dir, name), "utf8")).join("\n");
    const declared = (name: string): string[] => {
      const head = new RegExp(`create or replace function public\\.${name}\\(([^)]*)\\)`).exec(sql)?.[1] ?? "";
      return [...head.matchAll(/\b(p_[a-z_]+)\b/g)].map((match) => match[1] ?? "").sort();
    };
    /* A call is recorded with its parameters even when the server has no such function. */
    await Promise.all([visitTasks.fetchVisitTasks("op1"), visitTasks.saveVisitTask("op1", null, "Yürüyüş", 0), visitTasks.archiveVisitTask("t1"), visitTasks.fetchVisitTaskMarks("v1"), dayRoute.fetchDayRoute("o1", "2026-12-28", null), reports.fetchServiceStatement("o1", "2026-12-01", "csv", null)]);
    for (const name of ["org_visit_tasks", "org_visit_task_save", "org_visit_task_archive", "org_visit_task_marks", "console_day_route", "console_service_statement"]) {
      expect(Object.keys(last(name) ?? {}).sort(), name).toEqual(declared(name));
    }
  });
});
