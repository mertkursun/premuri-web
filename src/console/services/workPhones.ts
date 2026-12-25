import type { WorkPhone } from "../types/org";
import { hasOnly, isRow, oneOf, run, str, strict, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/**
 * Work phone of a staff member (gap plan G11 follow-up; `20270120000006_org_followups.sql`). The number lives in its
 * own table without a client grant: owner and manager read and write it here, nobody else ever calls these.
 */
const PHONE_STATUSES = ["saved", "cleared", "unchanged"] as const;
export type WorkPhoneStatus = (typeof PHONE_STATUSES)[number];
export interface WorkPhoneChange { memberId: string; status: WorkPhoneStatus; workPhone: string | null }

function parseWorkPhone(r: Row): WorkPhone | null {
  if (!hasOnly(r, ["member_id", "work_phone"])) return null;
  const memberId = str(r.member_id);
  const workPhone = str(r.work_phone);
  return memberId && workPhone ? { memberId, workPhone } : null;
}

/** The active members that have a work phone. */
export const fetchWorkPhones = (orgId: string): Promise<OrgResult<WorkPhone[]>> =>
  run(() => getSupabase().rpc("org_staff_work_phones", { p_org_id: orgId }), (data) => strict(data, parseWorkPhone));

function parseWorkPhoneChange(data: unknown): WorkPhoneChange | null {
  if (!isRow(data) || !hasOnly(data, ["member_id", "status", "work_phone"])) return null;
  const memberId = str(data.member_id);
  const status = oneOf(PHONE_STATUSES, data.status);
  if (!memberId || !status || (data.work_phone !== null && typeof data.work_phone !== "string")) return null;
  return { memberId, status, workPhone: str(data.work_phone) };
}

/** `null` clears the number. The number is E.164: INVALID_PHONE otherwise. */
export const setWorkPhone = (memberId: string, workPhone: string | null): Promise<OrgResult<WorkPhoneChange>> =>
  run(() => getSupabase().rpc("org_set_member_work_phone", { p_member_id: memberId, p_work_phone: workPhone }), parseWorkPhoneChange);
