import type { createFake } from "./fakeSupabase";
import { memberRow, minutesAgo, patientRow } from "./rows";

type Fake = ReturnType<typeof createFake>;
type Over = Record<string, unknown>;

export const facilityRow = (over: Over = {}) => ({ id: "f1", org_id: "o1", name: "Çınar Huzurevi", capacity: 40, license_ref: "HZ-34-112", timezone: "Europe/Istanbul", round_times: ["08:00:00", "20:00:00"], round_grace_min: 60, status: "active", created_at: minutesAgo(90000), ...over });
export const unitRow = (id: string, name: string, over: Over = {}) => ({ id: `un-${id}`, org_id: "o1", facility_id: "f1", name, kind: "floor", default_care_level: null, sort_order: Number(id), archived_at: null, ...over });
export const roomRow = (id: string, unit: string, name: string, over: Over = {}) => ({ id: `r-${id}`, org_id: "o1", unit_id: `un-${unit}`, name, capacity: 2, sort_order: Number(id), ...over });
export const bedRow = (id: string, room: string, label: string, over: Over = {}) => ({ id: `b-${id}`, org_id: "o1", room_id: `r-${room}`, label, status: "active", ...over });
export const residentRow = (id: string, name: string, bed: [bed: string, label: string, room: string, roomName: string] | null, over: Over = {}) => ({
  org_patient_id: `p-${id}`, group_id: `g-${id}`, display_name: name, external_ref: null, care_level: "Yarı bağımlı", birth_year: 1944, gender: "female", admitted_on: "2026-11-02", status: "admitted", consent_status: "granted",
  unit_id: bed ? "un-1" : null, unit_name: bed ? "1. Kat" : null, room_id: bed ? `r-${bed[2]}` : null, room_name: bed ? bed[3] : null, bed_id: bed ? `b-${bed[0]}` : null, bed_label: bed ? bed[1] : null, ...over,
});
export const overviewRow = (unit: [id: string, name: string] | null, over: Over = {}) => ({ unit_id: unit ? `un-${unit[0]}` : null, unit_name: unit ? unit[1] : null, beds_usable: 3, beds_occupied: 1, beds_reserved: 1, beds_out_of_service: 1, residents_present: 1, staff: 2, on_duty: 1, open_alerts: 0, ...over });

/** A facility-mode organisation that also has a home-care patient: one facility, two units, three usable beds (one occupied, one held), one bed out of service. */
export function seedFacility(fake: Fake, modeFrom: string | null = "2026-12-01T00:00:00Z"): void {
  const { tables, rpcs } = fake.state;
  tables.organizations = [{ id: "o1", facility_mode_from: modeFrom }];
  /* One patient looked after at home: a "mixed" organisation, whose rail is the home-care menu plus the facility group. */
  tables.org_patients = [patientRow("hc", "Evde Bakım Hastası")];
  tables.org_facilities = [facilityRow()];
  tables.org_units = [unitRow("1", "1. Kat"), unitRow("2", "2. Kat")];
  tables.org_rooms = [roomRow("1", "1", "101"), roomRow("2", "1", "102")];
  tables.org_beds = [bedRow("1", "1", "A"), bedRow("2", "1", "B"), bedRow("3", "2", "A"), bedRow("4", "2", "B", { status: "out_of_service" })];
  tables.org_members = [memberRow("selin", "caregiver"), memberRow("burak", "caregiver"), memberRow("ece", "coordinator")];
  tables.org_unit_staff = [{ org_id: "o1", unit_id: "un-1", org_member_id: "m-selin" }];
  tables.org_staff_capabilities = [];
  tables.org_member_units = [];
  tables.org_shift_templates = [{ id: "tp-1", org_id: "o1", facility_id: "f1", name: "Gündüz", start_time: "08:00:00", duration_min: 480, color_key: "day" }];
  tables.org_unit_shifts = [];
  tables.org_duty_sessions = [];
  tables.org_resident_contacts = [];
  rpcs.console_group_overview_page = () => [];
  rpcs.org_staff_directory = ({ p_after_member_id }) => (p_after_member_id ? [] : [{ member_id: "m-selin", full_name: "Selin Akın", email: null }, { member_id: "m-burak", full_name: "Burak Er", email: null }, { member_id: "m-ece", full_name: "Ece Tan", email: null }]);
  rpcs.org_facility_overview = () => [overviewRow(null, { open_alerts: 2 }), overviewRow(["1", "1. Kat"]), overviewRow(["2", "2. Kat"], { beds_usable: 0, beds_occupied: 0, beds_reserved: 0, beds_out_of_service: 0, residents_present: 0, staff: 0, on_duty: 0 })];
  rpcs.org_facility_residents = () => [residentRow("1", "Ayten Demir", ["1", "A", "1", "101"]), residentRow("2", "Zehra Kılıç", ["2", "B", "1", "101"], { status: "pending_consent", consent_status: "pending", birth_year: null, care_level: null })];
}

export const FACILITY_TABLES = ["org_facilities", "org_units", "org_rooms", "org_beds", "org_shift_templates", "org_unit_staff", "org_staff_capabilities", "org_member_units", "org_unit_shifts", "org_duty_sessions", "org_resident_contacts"] as const;
