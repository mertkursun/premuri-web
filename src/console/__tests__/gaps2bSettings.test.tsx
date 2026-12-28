import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { facilityRow, residentRow, seedFacility } from "./facilityRows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob(["../routes/org/facility/*.tsx"])).map((load) => load()));
const { FACILITY_PATHS } = await import("../routes/facilityPaths");
const residents = await import("../services/facility/residents");
const summary = await import("../services/facility/familySummary");
const switches = await import("../services/facility/switches");
const { parseVisitor } = await import("../services/facility/visitors");

const last = (name: string) => fake.callsOf(name).at(-1);
const card = async (name: string) => within(await screen.findByRole("region", { name }));
const readiness = (over: Record<string, unknown> = {}) => ({ is_allowed: true, ack: { required_version: "2027-01", given_version: null, given_at: null, given_by_name: null, is_current: false }, is_dpa_current: true, eligible_residents: 3, last_push_at: null, family_summary_enabled: false, can_enable: false, can_ack: true, ...over });
const switchState = (over: Record<string, unknown> = {}) => ({ incident_family_notify_enabled: false, care_plan_approval_enabled: false, care_gap_alert_enabled: false, care_gap_check_time: "21:00", assessments_enabled: false, visitor_desk_mobile_enabled: false, family_summary_enabled: false, family_summary_time: "19:00", can_edit: true, ...over });
const visitor = (over: Record<string, unknown> = {}) => ({ id: "v1", org_patient_id: "p-1", resident_name: "Ayten Demir", unit_id: "un-1", unit_name: "1. Kat", room_name: "101", visitor_name: "Murat Demir", relation: "Oğlu", checked_in_at: "2026-12-27T10:00:00Z", checked_out_at: null, is_auto_closed: false, is_open: true, ...over });

beforeEach(() => {
  fake = createFake();
  seedFacility(fake);
  fake.state.tables.org_facilities = [facilityRow({ family_summary_enabled: false, family_summary_time: "19:00:00" })];
});
afterEach(cleanup);

describe("services of gaps plan 2B", () => {
  it("sends the switch setters with the server's parameter names and reads the value back", async () => {
    fake.state.rpcs.facility_set_incident_family_notify = ({ p_enabled }) => ({ status: "saved", incident_family_notify_enabled: p_enabled });
    fake.state.rpcs.org_resident_set_incident_family_notify = ({ p_on }) => ({ status: "saved", incident_family_notify_on: p_on });
    fake.state.rpcs.facility_set_care_plan_approval = ({ p_enabled }) => ({ status: "already", care_plan_approval_enabled: p_enabled });
    fake.state.rpcs.facility_set_assessments = ({ p_enabled }) => ({ status: "saved", assessments_enabled: p_enabled });
    fake.state.rpcs.facility_set_visitor_desk = ({ p_enabled }) => ({ status: "saved", visitor_desk_mobile_enabled: p_enabled });
    fake.state.rpcs.facility_set_care_gap = () => ({ status: "saved", care_gap_alert_enabled: true, care_gap_check_time: "21:30:00" });
    expect(await switches.setIncidentFamilyNotify("f1", true)).toEqual({ ok: true, data: true });
    expect(last("facility_set_incident_family_notify")).toEqual({ p_facility_id: "f1", p_enabled: true });
    expect(await switches.setResidentIncidentFamily("p-1", false)).toEqual({ ok: true, data: false });
    expect(last("org_resident_set_incident_family_notify")).toEqual({ p_org_patient_id: "p-1", p_on: false });
    expect(await switches.setCarePlanApproval("f1", true)).toEqual({ ok: true, data: true });
    expect(last("facility_set_care_plan_approval")).toEqual({ p_facility_id: "f1", p_enabled: true });
    expect(await switches.setAssessments("f1", false)).toEqual({ ok: true, data: false });
    expect(last("facility_set_assessments")).toEqual({ p_facility_id: "f1", p_enabled: false });
    expect(await switches.setVisitorDesk("f1", true)).toEqual({ ok: true, data: true });
    expect(last("facility_set_visitor_desk")).toEqual({ p_facility_id: "f1", p_enabled: true });
    expect(await switches.setCareGap("f1", true, null)).toEqual({ ok: true, data: { isEnabled: true, time: "21:30" } });
    expect(last("facility_set_care_gap")).toEqual({ p_facility_id: "f1", p_enabled: true, p_time: null });
    expect(switches.parseCareGap({ care_gap_alert_enabled: true })).toBeNull();
  });

  it("reads the switches of a facility and the incident switch of a resident", async () => {
    fake.state.rpcs.org_facility_switches = () => switchState({ assessments_enabled: true, care_gap_check_time: "22:30" });
    fake.state.rpcs.org_resident_incident_family_notify = () => ({ incident_family_notify_on: true, can_edit: true });
    expect(await switches.fetchFacilitySwitches("f1")).toEqual({ ok: true, data: { isOn: { incidentFamily: false, carePlanApproval: false, careGap: false, assessments: true, visitorDesk: false }, careGapTime: "22:30", canEdit: true } });
    expect(last("org_facility_switches")).toEqual({ p_facility_id: "f1" });
    expect(await switches.fetchResidentIncidentFamily("p-1")).toEqual({ ok: true, data: { isOn: true, canEdit: true } });
    expect(last("org_resident_incident_family_notify")).toEqual({ p_org_patient_id: "p-1" });
    expect(switches.parseFacilitySwitches({ ...switchState(), visitor_desk_mobile_enabled: null })).toBeNull();
    expect(switches.parseFacilitySwitches({ ...switchState(), care_gap_check_time: null })).toBeNull();
    expect(switches.parseFacilitySwitches({ ...switchState(), can_edit: undefined })?.canEdit).toBe(false);
    expect(switches.parseResidentIncidentFamily({ can_edit: true })).toBeNull();
    delete fake.state.rpcs.org_facility_switches;
    const missing = await switches.fetchFacilitySwitches("f1");
    expect(missing.ok ? null : missing.error.dbCode).toBe("PGRST202");
  });

  it("changes an expected return, and lets a later change win over the leave's own date, an emptied one included", async () => {
    fake.state.rpcs.org_resident_set_expected_return = () => ({ status: "saved", expected_return_at: null });
    expect((await residents.setExpectedReturn("p-1", null)).ok).toBe(true);
    expect(last("org_resident_set_expected_return")).toEqual({ p_org_patient_id: "p-1", p_expected_return_at: null });
    const away = new Map([["p-1", "on_leave"], ["p-2", "in_hospital"], ["p-3", "on_leave"]] as const);
    const rows = [
      { org_patient_id: "p-1", kind: "return_change", expected_return_at: "2027-01-05T09:00:00Z" },
      { org_patient_id: "p-1", kind: "return_change", expected_return_at: "2027-01-03T09:00:00Z" },
      { org_patient_id: "p-1", kind: "leave_out", expected_return_at: "2027-01-02T09:00:00Z" },
      { org_patient_id: "p-2", kind: "return_change", expected_return_at: null },
      { org_patient_id: "p-2", kind: "hospital_out", expected_return_at: "2027-01-09T09:00:00Z" },
      { org_patient_id: "p-3", kind: "leave_out", expected_return_at: "2027-01-04T09:00:00Z" },
      { org_patient_id: "p-3", kind: "return_change", expected_return_at: "2026-11-01T09:00:00Z" },
    ];
    expect([...residents.expectedReturns(rows, away)]).toEqual([["p-1", "2027-01-05T09:00:00Z"], ["p-3", "2027-01-04T09:00:00Z"]]);
  });

  it("reads where a visitor was recorded, the readiness of the family summary and the retention periods", () => {
    expect(parseVisitor(visitor({ source: "mobile", recorded_by_name: "Selin Akın" }))).toMatchObject({ source: "mobile", recordedByName: "Selin Akın" });
    expect(parseVisitor(visitor())).toMatchObject({ source: null, recordedByName: null });
    expect(summary.parseReadiness(readiness({ last_push_at: "2026-12-26T16:00:00Z" }))).toMatchObject({ isAllowed: true, ack: { requiredVersion: "2027-01", isCurrent: false }, eligibleResidents: 3, canEnable: false, canAck: true, lastPushAt: "2026-12-26T16:00:00Z" });
    expect(summary.parseReadiness({ is_allowed: true })).toBeNull();
    expect(summary.parseRetention({ clinical_prune_enabled: false, months: { dose_records: 120, visitors: 24, unknown: 1 } })).toEqual({ isPruneEnabled: false, months: { dose_records: 120, visitors: 24 } });
    expect(summary.parseRetention({})).toBeNull();
  });
});

describe("the modules card in the facility settings", () => {
  const TITLES = ["Olaylarda aileyi bilgilendirme", "Bakım planında onay", "Eksik bakım işareti uyarısı", "Değerlendirme formları", "Mobilde ziyaretçi kaydı"];
  const toggle = (scope: ReturnType<typeof within>, name: string) => scope.getByRole("switch", { name }) as HTMLButtonElement;

  it("reads every switch from the server and shows one toggle a row with its state", async () => {
    fake.state.rpcs.org_facility_switches = () => switchState({ incident_family_notify_enabled: true });
    fake.state.rpcs.facility_set_incident_family_notify = ({ p_enabled }) => ({ status: "saved", incident_family_notify_enabled: p_enabled });
    fake.state.rpcs.facility_set_visitor_desk = ({ p_enabled }) => ({ status: "saved", visitor_desk_mobile_enabled: p_enabled });
    await renderConsole(FACILITY_PATHS.settings, "manager");
    const modules = await card("Modüller");
    await modules.findByRole("switch", { name: TITLES[0] });
    expect(last("org_facility_switches")).toEqual({ p_facility_id: "f1" });
    expect(modules.getAllByRole("switch").map((node) => [node.getAttribute("aria-checked"), (node as HTMLButtonElement).disabled])).toEqual([["true", false], ["false", false], ["false", false], ["false", false], ["false", false]]);
    for (const title of TITLES) expect(toggle(modules, title)).toBeTruthy();
    expect(modules.getAllByText("Açık")).toHaveLength(1);
    expect(modules.getAllByText("Kapalı")).toHaveLength(4);
    expect(screen.queryByText(/oturumda/)).toBeNull();
    expect(modules.queryByRole("button", { name: "Aç" })).toBeNull();
    expect(modules.queryByRole("button", { name: "Kapat" })).toBeNull();
    fireEvent.click(toggle(modules, TITLES[0]));
    await waitFor(() => expect(toggle(modules, TITLES[0]).getAttribute("aria-checked")).toBe("false"));
    expect(last("facility_set_incident_family_notify")).toEqual({ p_facility_id: "f1", p_enabled: false });
    fireEvent.click(toggle(modules, TITLES[4]));
    await waitFor(() => expect(toggle(modules, TITLES[4]).getAttribute("aria-checked")).toBe("true"));
    expect(last("facility_set_visitor_desk")).toEqual({ p_facility_id: "f1", p_enabled: true });
    expect(modules.getAllByText("Kapalı")).toHaveLength(4);
  });

  it("says 'not opened yet' on a server without the read, and shows the server's refusal of a change", async () => {
    const view = await renderConsole(FACILITY_PATHS.settings);
    const closed = await card("Modüller");
    expect(await closed.findByText("Bu özellik henüz bu kurumda açılmadı.")).toBeTruthy();
    expect(closed.queryByRole("switch")).toBeNull();
    expect(closed.queryByRole("alert")).toBeNull();
    view.unmount();
    fake.state.rpcs.org_facility_switches = () => switchState();
    fake.state.rpcs.facility_set_care_plan_approval = () => { throw new DbError("ORG_CONTRACT_INACTIVE"); };
    await renderConsole(FACILITY_PATHS.settings);
    const modules = await card("Modüller");
    fireEvent.click(await modules.findByRole("switch", { name: TITLES[1] }));
    expect(await modules.findByRole("alert")).toBeTruthy();
    expect(toggle(modules, TITLES[1]).getAttribute("aria-checked")).toBe("false");
  });

  it("is passive for who may not change the switches", async () => {
    fake.state.rpcs.org_facility_switches = () => switchState({ care_gap_alert_enabled: true, can_edit: false });
    await renderConsole(FACILITY_PATHS.settings, "manager");
    const modules = await card("Modüller");
    await modules.findByRole("switch", { name: TITLES[2] });
    expect(modules.getAllByRole("switch").every((node) => (node as HTMLButtonElement).disabled)).toBe(true);
    expect((modules.getByLabelText("Denetim saati") as HTMLInputElement).disabled).toBe(true);
    expect(modules.queryByRole("button", { name: "Saati kaydet" })).toBeNull();
    expect(modules.getByText("Bu ayarı yalnız kurum sahibi ve yöneticiler değiştirebilir.")).toBeTruthy();
  });

  it("shows the saved care gap hour, sends a new one only inside 18:00–23:30, and keeps the hour when the switch changes", async () => {
    fake.state.rpcs.org_facility_switches = () => switchState({ care_gap_alert_enabled: true, care_gap_check_time: "22:30" });
    fake.state.rpcs.facility_set_care_gap = ({ p_enabled, p_time }) => ({ status: "saved", care_gap_alert_enabled: p_enabled, care_gap_check_time: `${typeof p_time === "string" ? p_time : "23:00"}:00` });
    await renderConsole(FACILITY_PATHS.settings);
    const modules = await card("Modüller");
    const hour = () => modules.getByLabelText("Denetim saati") as HTMLInputElement;
    await modules.findByRole("switch", { name: TITLES[2] });
    expect(hour().value).toBe("22:30");
    expect((modules.getByRole("button", { name: "Saati kaydet" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(hour(), { target: { value: "12:00" } });
    fireEvent.click(modules.getByRole("button", { name: "Saati kaydet" }));
    expect(await modules.findByText("18:00 ile 23:30 arasında bir saat seçin.")).toBeTruthy();
    expect(fake.callsOf("facility_set_care_gap")).toHaveLength(0);
    fireEvent.change(hour(), { target: { value: "23:00" } });
    fireEvent.click(modules.getByRole("button", { name: "Saati kaydet" }));
    await waitFor(() => expect(last("facility_set_care_gap")).toEqual({ p_facility_id: "f1", p_enabled: true, p_time: "23:00" }));
    await waitFor(() => expect((modules.getByRole("button", { name: "Saati kaydet" }) as HTMLButtonElement).disabled).toBe(true));
    expect(hour().value).toBe("23:00");
    fireEvent.click(toggle(modules, TITLES[2]));
    await waitFor(() => expect(last("facility_set_care_gap")).toEqual({ p_facility_id: "f1", p_enabled: false, p_time: null }));
    await waitFor(() => expect(toggle(modules, TITLES[2]).getAttribute("aria-checked")).toBe("false"));
    expect(hour().value).toBe("23:00");
  });
});

describe("the incident switch of a resident", () => {
  const openResident = async (role: "owner" | "manager" | "coordinator" = "manager") => {
    fake.state.rpcs.org_facility_residents = () => [residentRow("1", "Ayten Demir", ["1", "A", "1", "101"])];
    await renderConsole(FACILITY_PATHS.residents, role);
    fireEvent.click(await screen.findByRole("button", { name: "Ayten Demir" }));
    return within(await screen.findByRole("dialog"));
  };

  it("reads the state from the server and changes it with one toggle", async () => {
    fake.state.rpcs.org_resident_incident_family_notify = () => ({ incident_family_notify_on: true, can_edit: true });
    fake.state.rpcs.org_resident_set_incident_family_notify = ({ p_on }) => ({ status: "saved", incident_family_notify_on: p_on });
    const dialog = await openResident();
    const own = within(await dialog.findByRole("region", { name: "Olaylarda aileyi bilgilendirme" }));
    const toggle = own.getByRole("switch", { name: "Olaylarda aileyi bilgilendirme" }) as HTMLButtonElement;
    expect([toggle.getAttribute("aria-checked"), toggle.disabled]).toEqual(["true", false]);
    expect(own.getByText("Açık")).toBeTruthy();
    expect(last("org_resident_incident_family_notify")).toEqual({ p_org_patient_id: "p-1" });
    expect(own.queryByRole("button", { name: "Aç" })).toBeNull();
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("false"));
    expect(last("org_resident_set_incident_family_notify")).toEqual({ p_org_patient_id: "p-1", p_on: false });
    expect(own.getByText("Kapalı")).toBeTruthy();
  });

  it("is passive with 'not opened yet' on a server without the read, and is not there for a coordinator", async () => {
    const dialog = await openResident();
    const own = within(await dialog.findByRole("region", { name: "Olaylarda aileyi bilgilendirme" }));
    expect((own.getByRole("switch") as HTMLButtonElement).disabled).toBe(true);
    expect(own.getByText("Bu özellik henüz bu kurumda açılmadı.")).toBeTruthy();
    cleanup();
    const asked = fake.callsOf("org_resident_incident_family_notify").length;
    fake.state.rpcs.org_resident_incident_family_notify = () => ({ incident_family_notify_on: true, can_edit: true });
    const other = await openResident("coordinator");
    await other.findByRole("button", { name: "Kapat" });
    expect(other.queryByRole("region", { name: "Olaylarda aileyi bilgilendirme" })).toBeNull();
    expect(fake.callsOf("org_resident_incident_family_notify")).toHaveLength(asked);
  });
});

describe("family summary: what is needed first, and the owner's statement", () => {
  it("lists the five conditions, keeps the switch passive until they hold, and saves the statement only with the box ticked", async () => {
    let answer = readiness();
    fake.state.rpcs.org_family_summary_readiness = () => answer;
    fake.state.rpcs.org_ack_family_summary = () => { answer = readiness({ can_enable: true, ack: { required_version: "2027-01", given_version: "2027-01", given_at: "2026-12-27T09:00:00Z", given_by_name: "Deniz Kaya", is_current: true } }); return { status: "saved" }; };
    await renderConsole(FACILITY_PATHS.settings, "owner");
    const family = await card("Aileye günlük özet");
    const list = within(await family.findByRole("list", { name: "Açmadan önce gerekenler" }));
    expect(list.getAllByRole("listitem")).toHaveLength(5);
    expect(list.getByText("3 sakin")).toBeTruthy();
    expect(list.getByText("Henüz gönderilmedi")).toBeTruthy();
    expect(last("org_family_summary_readiness")).toEqual({ p_facility_id: "f1" });
    const toggle = family.getByRole("switch", { name: "Yakınlara günlük özet bildirimi gönder" }) as HTMLButtonElement;
    expect(toggle.disabled).toBe(true);
    expect(family.getByText("Açmak için yukarıdaki koşulların tamamlanması gerekir.")).toBeTruthy();
    const save = family.getByRole("button", { name: "Beyanı kaydet" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.click(family.getByRole("checkbox"));
    fireEvent.click(save);
    await waitFor(() => expect(last("org_ack_family_summary")).toEqual({ p_org_id: "o1", p_version: "2027-01" }));
    await waitFor(() => expect(family.queryByRole("button", { name: "Beyanı kaydet" })).toBeNull());
    expect(await family.findByText(/Deniz Kaya/)).toBeTruthy();
    await waitFor(() => expect((family.getByRole("switch", { name: "Yakınlara günlük özet bildirimi gönder" }) as HTMLButtonElement).disabled).toBe(false));
  });

  it("offers no statement to a manager, and stays as it was on a server without the read", async () => {
    fake.state.rpcs.org_family_summary_readiness = () => readiness({ can_ack: false });
    const view = await renderConsole(FACILITY_PATHS.settings, "manager");
    const family = await card("Aileye günlük özet");
    expect(await family.findByRole("list", { name: "Açmadan önce gerekenler" })).toBeTruthy();
    expect(family.queryByRole("button", { name: "Beyanı kaydet" })).toBeNull();
    view.unmount();
    delete fake.state.rpcs.org_family_summary_readiness;
    await renderConsole(FACILITY_PATHS.settings, "manager");
    const plain = await card("Aileye günlük özet");
    const toggle = await plain.findByRole("switch", { name: "Yakınlara günlük özet bildirimi gönder" });
    expect((toggle as HTMLButtonElement).disabled).toBe(false);
    expect(plain.queryByRole("list", { name: "Açmadan önce gerekenler" })).toBeNull();
  });
});

describe("retention periods", () => {
  it("lists the periods the server gives, read-only, and draws nothing without them", async () => {
    fake.state.rpcs.enterprise_retention_summary = () => ({ clinical_prune_enabled: false, months: { dose_records: 120, incidents: 120, visitors: 24 } });
    const view = await renderConsole(FACILITY_PATHS.settings);
    const table = within(await screen.findByRole("region", { name: "Kayıt saklama süreleri" }));
    expect(table.getByRole("rowheader", { name: "Doz kayıtları" })).toBeTruthy();
    expect(table.getByRole("rowheader", { name: "Ziyaretçi defteri" })).toBeTruthy();
    expect(table.getAllByRole("row")).toHaveLength(4);
    expect(table.getByText("Otomatik silme kapalı")).toBeTruthy();
    expect(table.queryByRole("button")).toBeNull();
    view.unmount();
    delete fake.state.rpcs.enterprise_retention_summary;
    await renderConsole(FACILITY_PATHS.settings);
    await card("Aileye günlük özet");
    expect(screen.queryByRole("region", { name: "Kayıt saklama süreleri" })).toBeNull();
  });
});

describe("visitor log: where a row was recorded", () => {
  it("shows the source column only when the server sends it", async () => {
    const list = (items: unknown[]) => ({ day: "2026-12-27", today: "2026-12-27", timezone: "Europe/Istanbul", is_truncated: false, items });
    fake.state.rpcs.org_facility_visitors = () => list([visitor({ source: "mobile", recorded_by_name: "Selin Akın" }), visitor({ id: "v2", visitor_name: "Elif Kılıç", source: "console", recorded_by_name: null })]);
    const view = await renderConsole(FACILITY_PATHS.visitors);
    expect(await screen.findByRole("columnheader", { name: "Kaynak" })).toBeTruthy();
    expect(screen.getByText("Mobil")).toBeTruthy();
    expect(screen.getByText("Panel")).toBeTruthy();
    expect(screen.getByText("Selin Akın")).toBeTruthy();
    view.unmount();
    fake.state.rpcs.org_facility_visitors = () => list([visitor()]);
    await renderConsole(FACILITY_PATHS.visitors);
    expect(await screen.findByRole("rowheader", { name: /Murat Demir/ })).toBeTruthy();
    expect(screen.queryByRole("columnheader", { name: "Kaynak" })).toBeNull();
  });
});

describe("changing the expected return of a resident who is out", () => {
  it("is offered only while the resident is out, refuses a past date and sends the new one", async () => {
    fake.state.rpcs.org_facility_residents = () => [residentRow("1", "Ayten Demir", ["1", "A", "1", "101"], { status: "on_leave" }), residentRow("3", "Fatma Er", ["3", "A", "2", "102"])];
    fake.state.rpcs.org_resident_set_expected_return = ({ p_expected_return_at }) => ({ status: "saved", expected_return_at: p_expected_return_at });
    await renderConsole(FACILITY_PATHS.residents, "coordinator");
    fireEvent.click(await screen.findByRole("button", { name: "Fatma Er" }));
    await screen.findByRole("dialog");
    expect(screen.queryByRole("button", { name: "Dönüş tarihini değiştir" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Kapat" }));
    fireEvent.click(await screen.findByRole("button", { name: "Ayten Demir" }));
    fireEvent.click(await screen.findByRole("button", { name: "Dönüş tarihini değiştir" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Ayten Demir · beklenen dönüş" }));
    fireEvent.change(dialog.getByLabelText("Yeni beklenen dönüş"), { target: { value: "2020-01-01T10:00" } });
    fireEvent.click(dialog.getByRole("button", { name: "Kaydet" }));
    expect(await dialog.findByText("Şimdiden sonraki bir zaman seçin.")).toBeTruthy();
    expect(fake.callsOf("org_resident_set_expected_return")).toHaveLength(0);
    const soon = new Date(Date.now() + 86_400_000);
    fireEvent.change(dialog.getByLabelText("Yeni beklenen dönüş"), { target: { value: new Date(soon.getTime() - soon.getTimezoneOffset() * 60_000).toISOString().slice(0, 16) } });
    fireEvent.click(dialog.getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(fake.callsOf("org_resident_set_expected_return")).toHaveLength(1));
    expect(last("org_resident_set_expected_return")).toMatchObject({ p_org_patient_id: "p-1" });
    expect(typeof (last("org_resident_set_expected_return") as Record<string, unknown>).p_expected_return_at).toBe("string");
  });

  it("takes the date away with an empty field", async () => {
    fake.state.rpcs.org_facility_residents = () => [residentRow("1", "Ayten Demir", ["1", "A", "1", "101"], { status: "in_hospital" })];
    fake.state.rpcs.org_resident_set_expected_return = () => ({ status: "saved", expected_return_at: null });
    await renderConsole(FACILITY_PATHS.residents);
    fireEvent.click(await screen.findByRole("button", { name: "Ayten Demir" }));
    fireEvent.click(await screen.findByRole("button", { name: "Dönüş tarihini değiştir" }));
    fireEvent.click(await screen.findByRole("button", { name: "Tarihi kaldır" }));
    await waitFor(() => expect(last("org_resident_set_expected_return")).toEqual({ p_org_patient_id: "p-1", p_expected_return_at: null }));
  });
});
