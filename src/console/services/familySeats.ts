import { FAMILY_SEAT_ROLES, type FamilySeat } from "../types/org";
import { done, list, oneOf, run, str, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

function parseSeat(r: Row): FamilySeat | null {
  const seatId = str(r.seat_id);
  const memberId = str(r.member_id);
  const groupId = str(r.group_id);
  const role = oneOf(FAMILY_SEAT_ROLES, r.role);
  const joinedAt = str(r.joined_at);
  if (!seatId || !memberId || !groupId || !role || !joinedAt) return null;
  return { seatId, memberId, groupId, role, joinedAt, patientName: str(r.patient_name), isConsentSubject: r.is_consent_subject === true };
}

/** Family access that staff (also former staff) hold in groups of the organization; owner and manager only (20270110000019). */
export const fetchFamilySeats = (orgId: string): Promise<OrgResult<FamilySeat[]>> =>
  run(() => getSupabase().rpc("org_family_seats", { p_org_id: orgId }), (data) => (Array.isArray(data) ? list(data, parseSeat) : null));

export const removeFamilySeat = (seatId: string): Promise<OrgResult<true>> => run(() => getSupabase().rpc("org_remove_family_seat", { p_seat_id: seatId }), done);
