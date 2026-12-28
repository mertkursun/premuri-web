import { isRow, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { runFacilityMed } from "./call";

/**
 * The switches of gaps plan 2B (CARE-HOME-API §13.0). All are off by default. Their state is read with the two
 * functions of §13.15; each setter answers with the value it left behind.
 */
const flag = (key: string) => (data: unknown): boolean | null => (isRow(data) && typeof data[key] === "boolean" ? (data[key] as boolean) : null);
const hhmm = (value: unknown): string | null => (typeof value === "string" && /^\d{2}:\d{2}/.test(value) ? value.slice(0, 5) : null);

/* ---- §13.15 The reads ---- */
export const FACILITY_SWITCHES = ["incidentFamily", "carePlanApproval", "careGap", "assessments", "visitorDesk"] as const;
export type FacilitySwitchName = (typeof FACILITY_SWITCHES)[number];
export interface FacilitySwitches { isOn: Record<FacilitySwitchName, boolean>; careGapTime: string; canEdit: boolean }
const SWITCH_COLUMNS: Record<FacilitySwitchName, string> = {
  incidentFamily: "incident_family_notify_enabled",
  carePlanApproval: "care_plan_approval_enabled",
  careGap: "care_gap_alert_enabled",
  assessments: "assessments_enabled",
  visitorDesk: "visitor_desk_mobile_enabled",
};
export function parseFacilitySwitches(data: unknown): FacilitySwitches | null {
  if (!isRow(data)) return null;
  const row: Row = data;
  const careGapTime = hhmm(row.care_gap_check_time);
  if (!careGapTime || FACILITY_SWITCHES.some((name) => typeof row[SWITCH_COLUMNS[name]] !== "boolean")) return null;
  const isOn = Object.fromEntries(FACILITY_SWITCHES.map((name) => [name, row[SWITCH_COLUMNS[name]] === true])) as Record<FacilitySwitchName, boolean>;
  return { isOn, careGapTime, canEdit: row.can_edit === true };
}
/** Owner, manager and coordinator; `canEdit` says whether the caller may change them. */
export const fetchFacilitySwitches = (facilityId: string): Promise<OrgResult<FacilitySwitches>> =>
  runFacilityMed(() => getSupabase().rpc("org_facility_switches", { p_facility_id: facilityId }), parseFacilitySwitches);

export interface ResidentIncidentFamily { isOn: boolean; canEdit: boolean }
export const parseResidentIncidentFamily = (data: unknown): ResidentIncidentFamily | null =>
  isRow(data) && typeof data.incident_family_notify_on === "boolean" ? { isOn: data.incident_family_notify_on, canEdit: data.can_edit === true } : null;
/** Owner and manager: the incident switch of one resident. */
export const fetchResidentIncidentFamily = (orgPatientId: string): Promise<OrgResult<ResidentIncidentFamily>> =>
  runFacilityMed(() => getSupabase().rpc("org_resident_incident_family_notify", { p_org_patient_id: orgPatientId }), parseResidentIncidentFamily);

/* ---- The setters ---- */

/** Owner and manager (§13.5): the family may be told about an incident, when somebody decides so for that incident. */
export const setIncidentFamilyNotify = (facilityId: string, isEnabled: boolean): Promise<OrgResult<boolean>> =>
  runFacilityMed(() => getSupabase().rpc("facility_set_incident_family_notify", { p_facility_id: facilityId, p_enabled: isEnabled }), flag("incident_family_notify_enabled"));

/** Owner and manager; switching it on needs the granted consent of the group. */
export const setResidentIncidentFamily = (orgPatientId: string, isOn: boolean): Promise<OrgResult<boolean>> =>
  runFacilityMed(() => getSupabase().rpc("org_resident_set_incident_family_notify", { p_org_patient_id: orgPatientId, p_on: isOn }), flag("incident_family_notify_on"));

/** Owner and manager (§13.6): with it on, the live care plan changes only when a draft is approved. */
export const setCarePlanApproval = (facilityId: string, isEnabled: boolean): Promise<OrgResult<boolean>> =>
  runFacilityMed(() => getSupabase().rpc("facility_set_care_plan_approval", { p_facility_id: facilityId, p_enabled: isEnabled }), flag("care_plan_approval_enabled"));

/** Owner and manager (§13.8): the facility's own scored forms. */
export const setAssessments = (facilityId: string, isEnabled: boolean): Promise<OrgResult<boolean>> =>
  runFacilityMed(() => getSupabase().rpc("facility_set_assessments", { p_facility_id: facilityId, p_enabled: isEnabled }), flag("assessments_enabled"));

/** Owner and manager (§13.9): staff on duty record visitors on their phone. */
export const setVisitorDesk = (facilityId: string, isEnabled: boolean): Promise<OrgResult<boolean>> =>
  runFacilityMed(() => getSupabase().rpc("facility_set_visitor_desk", { p_facility_id: facilityId, p_enabled: isEnabled }), flag("visitor_desk_mobile_enabled"));

export interface CareGapSetting { isEnabled: boolean; time: string }
export const CARE_GAP_HOURS = { min: "18:00", max: "23:30", fallback: "21:00" } as const;
export function parseCareGap(data: unknown): CareGapSetting | null {
  if (!isRow(data)) return null;
  const row: Row = data;
  const time = hhmm(row.care_gap_check_time);
  return typeof row.care_gap_alert_enabled === "boolean" && time ? { isEnabled: row.care_gap_alert_enabled, time } : null;
}
/** Owner and manager (§13.7). `time` null keeps the hour; 18:00–23:30 on the facility's clock. */
export const setCareGap = (facilityId: string, isEnabled: boolean, time: string | null): Promise<OrgResult<CareGapSetting>> =>
  runFacilityMed(() => getSupabase().rpc("facility_set_care_gap", { p_facility_id: facilityId, p_enabled: isEnabled, p_time: time }), parseCareGap);
