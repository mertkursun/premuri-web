import { FAMILY_DECISIONS, FAMILY_DELIVERIES, FAMILY_NOTIFY_STATUSES, type FamilyNotifyStatus, type IncidentFamilyState } from "../../types/facilityG2bIncidents";
import { isRow, num, oneOf, str } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { anything, runFacilityMed } from "./call";

/**
 * Telling the family about an incident (CARE-HOME-API §13.5). Nothing is sent by itself: an owner or a manager decides
 * for one incident, once. What the family receives names the resident and asks to call the facility; nothing else.
 * The decision only asks for the push: `delivery` says whether it was handed over to a phone (review fix O3).
 */
export function parseFamilyState(data: unknown): IncidentFamilyState | null {
  if (!isRow(data) || typeof data.facility_enabled !== "boolean" || typeof data.resident_on !== "boolean") return null;
  return {
    facilityEnabled: data.facility_enabled, residentOn: data.resident_on, decision: oneOf(FAMILY_DECISIONS, data.decision),
    decidedAt: str(data.decided_at), decidedByName: str(data.decided_by_name), recipientCount: num(data.recipient_count) ?? 0, canDecide: data.can_decide === true,
    delivery: oneOf(FAMILY_DELIVERIES, data.delivery), pushedAt: str(data.pushed_at), pushedCount: num(data.pushed_count),
  };
}
/** No audit row: no content of the incident is in the answer. */
export const fetchIncidentFamilyState = (incidentId: string): Promise<OrgResult<IncidentFamilyState>> =>
  runFacilityMed(() => getSupabase().rpc("org_incident_family_state", { p_incident_id: incidentId }), parseFamilyState);

const parseNotify = (data: unknown): FamilyNotifyStatus | null => (isRow(data) ? oneOf(FAMILY_NOTIFY_STATUSES, data.status) : null);
/** `no_recipients`: the group has no family member; nothing was written and the decision stays open. */
export const notifyIncidentFamily = (incidentId: string): Promise<OrgResult<FamilyNotifyStatus>> =>
  runFacilityMed(() => getSupabase().rpc("org_incident_notify_family", { p_incident_id: incidentId }), parseNotify);

/** "The family will not be told": nothing can be sent for that incident afterwards. */
export const skipIncidentFamily = (incidentId: string): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("org_incident_skip_family", { p_incident_id: incidentId }), anything);
