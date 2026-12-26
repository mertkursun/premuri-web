import { HANDOVER_AUTO_KINDS, HANDOVER_CATEGORIES, type Handover, type HandoverAuto, type HandoverNote, type HandoverSession, type Mar, type Wristband, type WristbandList } from "../../types/facilityMeds";
import { list, oneOf, str, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { anything, runFacilityMed } from "./call";
import { parseMar } from "./marParse";
import { clock, flag, place, rowOf, whole } from "./medParse";

/** One resident's administration chart for `from`…`to` (at most 31 days; the server refuses more). One audit row per call. */
export const fetchMar = (orgPatientId: string, from: string, to: string): Promise<OrgResult<Mar>> =>
  runFacilityMed(() => getSupabase().rpc("org_facility_mar", { p_org_patient_id: orgPatientId, p_from: from, p_to: to }), parseMar);

/* ---- Wristbands (§11.5, §11.11) ---- */
export function parseWristband(r: Row): Wristband | null {
  const orgPatientId = str(r.org_patient_id);
  const displayName = str(r.display_name);
  if (!orgPatientId || !displayName) return null;
  /* `token` is not read here: this is the call without tokens. The print view reads it (`wristbandTokens.ts`). */
  return { orgPatientId, displayName, birthYear: whole(r.birth_year), hasToken: flag(r.has_token), issuedAt: str(r.issued_at), issuedByName: str(r.issued_by_name), ...place(r) };
}
export function parseWristbands(data: unknown): WristbandList | null {
  const r = rowOf(data);
  return r && Array.isArray(r.items) ? { isScanRequired: flag(r.resident_scan_required), isTruncated: flag(r.is_truncated), items: list(r.items, parseWristband) } : null;
}
/** The state of the wristbands. Always the call WITHOUT tokens; the print view asks with them (`wristbandTokens.ts`). */
export const fetchWristbands = (facilityId: string, unitId: string | null): Promise<OrgResult<WristbandList>> =>
  runFacilityMed(() => getSupabase().rpc("org_facility_scan_tokens", { p_facility_id: facilityId, p_unit_id: unitId, p_with_tokens: false }), parseWristbands);

/** Whether a dose needs the wristband scanned (owner, manager). */
export const setResidentScan = (facilityId: string, isRequired: boolean): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("facility_set_resident_scan", { p_facility_id: facilityId, p_required: isRequired }), anything);

/* ---- Handover (§11.6): read only for the console; no audit row ---- */
function parseNote(r: Row): HandoverNote | null {
  const id = str(r.id);
  const category = oneOf(HANDOVER_CATEGORIES, r.category);
  const body = str(r.body);
  const createdAt = str(r.created_at);
  if (!id || !category || !body || !createdAt) return null;
  return { id, residentName: str(r.resident_name), category, isHigh: r.priority === "high", body, isOpenTask: flag(r.is_open_task), closedAt: str(r.closed_at), authorName: str(r.author_name), createdAt };
}
function parseAuto(r: Row): HandoverAuto | null {
  const kind = oneOf(HANDOVER_AUTO_KINDS, r.kind);
  return kind ? { kind, residentName: str(r.resident_name), medicationName: str(r.medication_name), doseTime: clock(r.dose_time), dueAt: str(r.due_at) } : null;
}
function parseSession(r: Row): HandoverSession | null {
  const userId = str(r.user_id);
  const startedAt = str(r.started_at);
  return userId && startedAt ? { userId, displayName: str(r.display_name), startedAt, ackedThrough: str(r.acked_through) } : null;
}
export function parseHandover(data: unknown): Handover | null {
  const r = rowOf(data);
  return r && Array.isArray(r.notes) ? { notes: list(r.notes, parseNote), auto: list(r.auto, parseAuto), sessions: list(r.sessions, parseSession) } : null;
}
export const fetchHandover = (unitId: string): Promise<OrgResult<Handover>> => runFacilityMed(() => getSupabase().rpc("facility_handover_data", { p_unit_id: unitId }), parseHandover);
