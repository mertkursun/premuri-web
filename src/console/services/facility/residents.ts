import { CONSENT_STATES, GENDERS, RESIDENT_STATUSES, type ContactInput, type FamilyView, type Gender, type MoveReason, type Resident, type ResidentContact, type ResidentStatus, type UnitOverview } from "../../types/facility";
import { isRow, list, num, oneOf, run, str, strict, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { anything, idOf, runFacility, runFacilityMed } from "./call";

/** Residents of a facility (CARE-HOME-API §3). The list writes one audit row per request: read it once, never on a timer. */
export function parseResident(r: Row): Resident | null {
  const orgPatientId = str(r.org_patient_id);
  const displayName = str(r.display_name);
  const status = oneOf(RESIDENT_STATUSES, r.status);
  if (!orgPatientId || !displayName || !status) return null;
  return {
    orgPatientId, displayName, status,
    groupId: str(r.group_id),
    externalRef: str(r.external_ref),
    careLevel: str(r.care_level),
    birthYear: num(r.birth_year),
    gender: oneOf(GENDERS, r.gender),
    admittedOn: str(r.admitted_on),
    consent: oneOf(CONSENT_STATES, r.consent_status) ?? "none",
    unitId: str(r.unit_id),
    unitName: str(r.unit_name),
    roomId: str(r.room_id),
    roomName: str(r.room_name),
    bedId: str(r.bed_id),
    bedLabel: str(r.bed_label),
  };
}

export const fetchResidents = (facilityId: string, unitId: string | null = null): Promise<OrgResult<Resident[]>> =>
  runFacility(() => getSupabase().rpc("org_facility_residents", { p_facility_id: facilityId, p_unit_id: unitId }), (data) => strict(data, parseResident));

const COUNTS = ["beds_usable", "beds_occupied", "beds_reserved", "beds_out_of_service", "residents_present", "staff", "on_duty", "open_alerts"] as const;
export function parseOverview(r: Row): UnitOverview | null {
  const values = COUNTS.map((key) => num(r[key]));
  if (values.some((value) => value === null)) return null;
  const [bedsUsable, bedsOccupied, bedsReserved, bedsOutOfService, residentsPresent, staff, onDuty, openAlerts] = values as number[];
  return { unitId: str(r.unit_id), unitName: str(r.unit_name), bedsUsable: bedsUsable ?? 0, bedsOccupied: bedsOccupied ?? 0, bedsReserved: bedsReserved ?? 0, bedsOutOfService: bedsOutOfService ?? 0, residentsPresent: residentsPresent ?? 0, staff: staff ?? 0, onDuty: onDuty ?? 0, openAlerts: openAlerts ?? 0 };
}
/** Numbers per unit; the row without a unit is the facility total. No audit row, safe to refresh. */
export const fetchOverview = (facilityId: string): Promise<OrgResult<UnitOverview[]>> =>
  runFacility(() => getSupabase().rpc("org_facility_overview", { p_facility_id: facilityId }), (data) => strict(data, parseOverview));

export interface AdmitInput { displayName: string; birthYear: number | null; gender: Gender | null; careLevel: string | null; bedId: string | null; externalRef: string | null }
export interface Admitted { orgPatientId: string; groupId: string }
const parseAdmitted = (data: unknown): Admitted | null => {
  if (!isRow(data)) return null;
  const orgPatientId = str(data.org_patient_id);
  const groupId = str(data.group_id);
  return orgPatientId && groupId ? { orgPatientId, groupId } : null;
};
/** A new resident starts as `pending_consent`; the bed (when given) is held from this moment. */
export const admitResident = (facilityId: string, input: AdmitInput): Promise<OrgResult<Admitted>> =>
  runFacility(
    () => getSupabase().rpc("org_resident_admit", { p_facility_id: facilityId, p_display_name: input.displayName, p_birth_year: input.birthYear, p_gender: input.gender, p_care_level: input.careLevel, p_bed_id: input.bedId, p_external_ref: input.externalRef }),
    parseAdmitted,
  );

/**
 * Everything about the care (`care_level`, `wander_risk`, `family_view`, `checkin_enabled`, `notify_family_on_sos`)
 * needs a live consent (ORG_CONSENT_REQUIRED); birth year and gender can always be corrected. The last three are for
 * owner and manager only (a coordinator gets NOT_ALLOWED). A patch with `family_view` is audited as `family_view_change`.
 * `notify_family_on_sos` is accepted and stored, but nothing on the server reads it: no screen sends it.
 */
export interface ResidentPatch { birth_year?: number | null; gender?: Gender | null; care_level?: string | null; wander_risk?: boolean; notify_family_on_sos?: boolean; family_view?: FamilyView; checkin_enabled?: boolean }
export const updateResident = (orgPatientId: string, patch: ResidentPatch): Promise<OrgResult<true>> =>
  runFacility(() => getSupabase().rpc("org_resident_update", { p_org_patient_id: orgPatientId, p_patch: patch }), anything);

export const moveResident = (orgPatientId: string, bedId: string, reason: MoveReason): Promise<OrgResult<true>> =>
  runFacility(() => getSupabase().rpc("org_resident_move", { p_org_patient_id: orgPatientId, p_bed_id: bedId, p_reason_code: reason }), anything);

export interface StatusChange { isChanged: boolean; status: ResidentStatus }
function parseStatusChange(data: unknown): StatusChange | null {
  if (!isRow(data)) return null;
  const status = oneOf(RESIDENT_STATUSES, data.resident_status);
  const outcome = oneOf(["ok", "unchanged"] as const, data.status);
  return status && outcome ? { isChanged: outcome === "ok", status } : null;
}
/**
 * A resident leaves, comes back, or the stay ends (20270201000031). Discharge and death free the bed; a resident taken
 * back from "deceased" returns without one. A server that does not have the function yet fails this one call only:
 * the pages of the earlier migrations stay.
 */
export const setResidentStatus = (orgPatientId: string, status: ResidentStatus, note: string | null, expectedReturnAt: string | null = null): Promise<OrgResult<StatusChange>> =>
  runFacilityMed(
    /* The fourth parameter (20270201000033) is sent only with a date: a server without it keeps taking the call of three. */
    () => getSupabase().rpc("org_resident_set_status", { p_org_patient_id: orgPatientId, p_status: status, p_note: note, ...(expectedReturnAt ? { p_expected_return_at: expectedReturnAt } : {}) }),
    parseStatusChange,
  );

/** The event that took a resident out, by status (the rule of `org_overdue_returns`). */
const OUT_KINDS = { on_leave: "leave_out", in_hospital: "hospital_out" } as const;
export type AwayStatus = keyof typeof OUT_KINDS;
export const isAway = (status: ResidentStatus): status is AwayStatus => status in OUT_KINDS;

/**
 * When the residents who are out are expected back: the newest "out" event of each, of the kind their status says,
 * unless a `return_change` was written after it (CARE-HOME-API §13.2), which then counts, an emptied date included.
 * Rows arrive newest first; a resident with no date in force is not in the answer.
 */
export const RETURN_CHANGE_KIND = "return_change";
export function expectedReturns(rows: unknown, away: ReadonlyMap<string, AwayStatus>): Map<string, string> {
  const seen = new Set<string>();
  const changed = new Map<string, string | null>();
  const found = new Map<string, string>();
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!isRow(row)) continue;
    const id = str(row.org_patient_id);
    const status = id ? away.get(id) : undefined;
    if (!id || !status || seen.has(id)) continue;
    if (row.kind === RETURN_CHANGE_KIND) {
      if (!changed.has(id)) changed.set(id, str(row.expected_return_at));
      continue;
    }
    if (row.kind !== OUT_KINDS[status]) continue;
    seen.add(id);
    const at = changed.has(id) ? changed.get(id) : str(row.expected_return_at);
    if (at) found.set(id, at);
  }
  return found;
}
const RETURN_ROWS_MAX = 1000;
export const fetchExpectedReturns = (away: ReadonlyMap<string, AwayStatus>): Promise<OrgResult<Map<string, string>>> =>
  run(
    () => getSupabase().from("org_resident_events").select("org_patient_id, kind, expected_return_at, occurred_at").in("org_patient_id", [...away.keys()]).in("kind", [...Object.values(OUT_KINDS), RETURN_CHANGE_KIND]).order("occurred_at", { ascending: false }).limit(RETURN_ROWS_MAX),
    (data) => (Array.isArray(data) ? expectedReturns(data, away) : null),
  );

/** Owner, manager and a coordinator of the unit (§13.2): a new date, or `null` to take it away, for a resident who is out. */
export const setExpectedReturn = (orgPatientId: string, expectedReturnAt: string | null): Promise<OrgResult<true>> =>
  runFacility(() => getSupabase().rpc("org_resident_set_expected_return", { p_org_patient_id: orgPatientId, p_expected_return_at: expectedReturnAt }), anything);

function parseContact(r: Row): ResidentContact | null {
  const id = str(r.id);
  const fullName = str(r.full_name);
  if (!id || !fullName) return null;
  return { id, fullName, relation: str(r.relation), phone: str(r.phone), isLegalRepresentative: r.is_legal_representative === true, guardianshipRef: str(r.guardianship_ref), guardianshipOn: str(r.guardianship_on), isPrimary: r.is_primary === true };
}
export const fetchContacts = (orgPatientId: string): Promise<OrgResult<ResidentContact[]>> =>
  run(
    () => getSupabase().from("org_resident_contacts").select("id, full_name, relation, phone, is_legal_representative, guardianship_ref, guardianship_on, is_primary").eq("org_patient_id", orgPatientId).order("created_at"),
    (data) => (Array.isArray(data) ? list(data, parseContact) : null),
  );

/** A legal representative needs the guardianship document and its date: RESIDENT_GUARDIANSHIP_REQUIRED. */
export const saveContact = (orgPatientId: string, input: ContactInput): Promise<OrgResult<string>> =>
  runFacility(
    () =>
      getSupabase().rpc("org_resident_contact_save", {
        p_org_patient_id: orgPatientId, p_contact_id: input.id, p_full_name: input.fullName, p_relation: input.relation, p_phone: input.phone,
        p_is_legal_representative: input.isLegalRepresentative, p_guardianship_ref: input.guardianshipRef, p_guardianship_on: input.guardianshipOn, p_is_primary: input.isPrimary,
      }),
    idOf("contact_id"),
  );
export const deleteContact = (contactId: string): Promise<OrgResult<true>> =>
  runFacility(() => getSupabase().rpc("org_resident_contact_delete", { p_contact_id: contactId }), anything);
