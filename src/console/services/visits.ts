import { LOCATION_STATUSES, VISIT_STATUSES, type OrgVisit, type VisitCorrection, type VisitPatch } from "../types/org";
import { done, embedded, isRow, num, oneOf, run, runPaged, str, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

const COLUMNS =
  "id, group_id, caregiver_user_id, caregiver_name_snapshot, shift_id, check_in_at, check_out_at, status, is_offline, is_corrected, check_in_distance_m, check_out_distance_m, location_status_in, location_status_out, created_at, org_patients(display_name)";

export function parseVisit(r: Row): OrgVisit | null {
  const id = str(r.id);
  const caregiverName = str(r.caregiver_name_snapshot);
  const checkInAt = str(r.check_in_at);
  const status = oneOf(VISIT_STATUSES, r.status);
  if (!id || !caregiverName || !checkInAt || !status) return null;
  return {
    id, caregiverName, checkInAt, status,
    groupId: str(r.group_id),
    patientName: str(embedded(r.org_patients)?.display_name),
    caregiverUserId: str(r.caregiver_user_id),
    shiftId: str(r.shift_id),
    checkOutAt: str(r.check_out_at),
    createdAt: str(r.created_at),
    isOffline: r.is_offline === true,
    isCorrected: r.is_corrected === true,
    distanceInM: num(r.check_in_distance_m),
    distanceOutM: num(r.check_out_distance_m),
    locationIn: oneOf(LOCATION_STATUSES, r.location_status_in) ?? "not_requested",
    locationOut: oneOf(LOCATION_STATUSES, r.location_status_out) ?? "not_requested",
  };
}

/** Visits that began in the span, newest first. */
export const fetchVisits = (orgId: string, fromIso: string, toIso: string): Promise<OrgResult<OrgVisit[]>> =>
  runPaged(
    (from, to) => getSupabase().from("org_visits").select(COLUMNS).eq("org_id", orgId).gte("check_in_at", fromIso).lt("check_in_at", toIso).order("check_in_at", { ascending: false }).order("id").range(from, to),
    parseVisit,
  );

/** One visit as it stands now; an error when it cannot be read. */
export const fetchVisit = (orgId: string, visitId: string): Promise<OrgResult<OrgVisit>> =>
  run(() => getSupabase().from("org_visits").select(COLUMNS).eq("org_id", orgId).eq("id", visitId).maybeSingle(), (data) => (isRow(data) ? parseVisit(data) : null));

function parseCorrection(r: Row): VisitCorrection | null {
  const id = str(r.id);
  const visitId = str(r.visit_id);
  const reason = str(r.reason);
  const correctedAt = str(r.corrected_at);
  if (!id || !visitId || !reason || !correctedAt) return null;
  const old = isRow(r.old_values) ? r.old_values : {};
  return { id, visitId, reason, correctedAt, correctedBy: str(r.corrected_by), oldIn: str(old.check_in_at), oldOut: str(old.check_out_at) };
}

export const fetchCorrections = (visitId: string): Promise<OrgResult<VisitCorrection[]>> =>
  runPaged(
    (from, to) => getSupabase().from("org_visit_corrections").select("id, visit_id, corrected_by, reason, corrected_at, old_values").eq("visit_id", visitId).order("corrected_at", { ascending: false }).range(from, to),
    parseCorrection,
  );

export const correctVisit = (visitId: string, patch: VisitPatch, reason: string): Promise<OrgResult<true>> =>
  run(() => getSupabase().rpc("org_correct_visit", { p_visit_id: visitId, p_patch: patch, p_reason: reason }), done);
