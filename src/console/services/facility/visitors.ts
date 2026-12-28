import { VISITOR_SOURCES, type VisitorEntry, type VisitorInput, type VisitorList, type VisitorQuery } from "../../types/facilityGaps2";
import { isRow, oneOf, str, strict, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { anything, runFacilityMed } from "./call";

/** The visitor log of a facility (CARE-HOME-API §12.2). The list writes one audit row per request: never on a timer. */
export function parseVisitor(r: Row): VisitorEntry | null {
  const id = str(r.id);
  const orgPatientId = str(r.org_patient_id);
  const residentName = str(r.resident_name);
  const visitorName = str(r.visitor_name);
  const checkedInAt = str(r.checked_in_at);
  if (!id || !orgPatientId || !residentName || !visitorName || !checkedInAt) return null;
  return {
    id, orgPatientId, residentName, visitorName, checkedInAt,
    unitId: str(r.unit_id), unitName: str(r.unit_name), roomName: str(r.room_name), relation: str(r.relation),
    checkedOutAt: str(r.checked_out_at), isAutoClosed: r.is_auto_closed === true, isOpen: r.is_open === true,
    source: oneOf(VISITOR_SOURCES, r.source), recordedByName: str(r.recorded_by_name),
  };
}

export function parseVisitorList(data: unknown): VisitorList | null {
  if (!isRow(data)) return null;
  const today = str(data.today);
  const timeZone = str(data.timezone);
  const items = strict(data.items, parseVisitor);
  return today && timeZone && items ? { day: str(data.day), today, timeZone, isTruncated: data.is_truncated === true, items } : null;
}

/** `day` null with `isOpenOnly`: everybody still inside, whatever the day of the entry. */
export const fetchVisitors = (facilityId: string, query: VisitorQuery): Promise<OrgResult<VisitorList>> =>
  runFacilityMed(() => getSupabase().rpc("org_facility_visitors", { p_facility_id: facilityId, p_day: query.day, p_unit_id: query.unitId, p_open_only: query.isOpenOnly }), parseVisitorList);

/** With a contact the server copies the name and the relation from it; without one the name is required. */
export const checkInVisitor = (orgPatientId: string, input: VisitorInput): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("org_visitor_check_in", { p_org_patient_id: orgPatientId, p_visitor_name: input.visitorName, p_relation: input.relation, p_contact_id: input.contactId }), anything);

export const checkOutVisitor = (visitId: string): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("org_visitor_check_out", { p_visit_id: visitId }), anything);
