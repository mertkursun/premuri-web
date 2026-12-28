import { RESIDENT_STATUSES } from "../../types/facility";
import type { IncidentSuggestion, MarkMissingResult } from "../../types/facilityG2bIncidents";
import { isRow, oneOf, str, strict, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { anything, runFacilityMed } from "./call";

/**
 * What follows an incident (CARE-HOME-API §13.3, §13.4). The server makes nothing an incident and changes no status by
 * itself: a person saves the incident with the functions of §12.3, and then links the conflict or marks the resident.
 */
export function parseSuggestion(r: Row): IncidentSuggestion | null {
  const conflictId = str(r.conflict_id);
  const orgPatientId = str(r.org_patient_id);
  const residentName = str(r.resident_name);
  const receivedAt = str(r.received_at);
  return conflictId && orgPatientId && residentName && receivedAt ? { conflictId, orgPatientId, residentName, receivedAt, unitId: str(r.unit_id), unitName: str(r.unit_name) } : null;
}
export const parseSuggestions = (data: unknown): IncidentSuggestion[] | null => (isRow(data) ? strict(data.items, parseSuggestion) : null);

/** Dose conflicts of the last 7 days that kept both records and have no answer yet; newest first. No audit row. */
export const fetchIncidentSuggestions = (facilityId: string): Promise<OrgResult<IncidentSuggestion[]>> =>
  runFacilityMed(() => getSupabase().rpc("org_incident_suggestions", { p_facility_id: facilityId }), parseSuggestions);

/** After the incident is saved: the conflict belongs to the resident of the incident. */
export const linkIncidentConflict = (incidentId: string, conflictId: string): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("org_incident_link_conflict", { p_incident_id: incidentId, p_conflict_id: conflictId }), anything);

/** "No incident needed": the suggestion leaves the list. */
export const dismissIncidentSuggestion = (conflictId: string): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("org_incident_suggestion_dismiss", { p_conflict_id: conflictId }), anything);

export function parseMarkMissing(data: unknown): MarkMissingResult | null {
  if (!isRow(data)) return null;
  const status = oneOf(["ok", "already"] as const, data.status);
  return status ? { status, residentStatus: oneOf(RESIDENT_STATUSES, data.resident_status) } : null;
}
/** An open incident of the kind `missing`: the resident's status becomes "missing" by the rules of the status function. */
export const markIncidentMissing = (incidentId: string): Promise<OrgResult<MarkMissingResult>> =>
  runFacilityMed(() => getSupabase().rpc("org_incident_mark_missing", { p_incident_id: incidentId }), parseMarkMissing);
