import {
  ALERT_KINDS, ALERT_STATUSES, DOSE_STATUSES, GROUP_ROLES, SHIFT_STATUSES, VISIT_STATUSES,
  type GroupAlert, type GroupCheckinDay, type GroupDetail, type GroupDose, type GroupShift, type GroupTeamMember, type GroupVisit,
} from "../types/org";
import { isRow, list, num, oneOf, run, str, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

function parseDose(r: Row): GroupDose | null {
  const medicationId = str(r.medication_id);
  const name = str(r.name);
  const time = str(r.time);
  const status = oneOf(DOSE_STATUSES, r.status);
  return medicationId && name && time && status ? { medicationId, name, time, status } : null;
}

function parseDay(r: Row): GroupCheckinDay | null {
  const date = str(r.date);
  return date ? { date, checkedInAt: str(r.checked_in_at) } : null;
}

function parseGroupAlert(r: Row): GroupAlert | null {
  const id = str(r.id);
  const kind = oneOf(ALERT_KINDS, r.kind);
  const status = oneOf(ALERT_STATUSES, r.status);
  const occurredAt = str(r.occurred_at);
  return id && kind && status && occurredAt ? { id, kind, status, occurredAt, acknowledgedAt: str(r.acknowledged_at) } : null;
}

function parseMember(r: Row): GroupTeamMember | null {
  const userId = str(r.user_id);
  const role = oneOf(GROUP_ROLES, r.role);
  return userId && role ? { userId, role, name: str(r.name), isStaff: r.is_staff === true, orgMemberId: str(r.org_member_id) } : null;
}

function parseShift(r: Row): GroupShift | null {
  const id = str(r.id);
  const startsAt = str(r.starts_at);
  const endsAt = str(r.ends_at);
  const status = oneOf(SHIFT_STATUSES, r.status);
  return id && startsAt && endsAt && status ? { id, caregiverUserId: str(r.caregiver_user_id), startsAt, endsAt, status } : null;
}

function parseVisit(r: Row): GroupVisit | null {
  const id = str(r.id);
  const caregiverName = str(r.caregiver_name);
  const checkInAt = str(r.check_in_at);
  const status = oneOf(VISIT_STATUSES, r.status);
  if (!id || !caregiverName || !checkInAt || !status) return null;
  return {
    id, caregiverName, checkInAt, status,
    checkOutAt: str(r.check_out_at),
    isOffline: r.is_offline === true,
    isCorrected: r.is_corrected === true,
    checkInDistanceM: num(r.check_in_distance_m),
    shiftId: str(r.shift_id),
  };
}

export function parseGroupDetail(data: unknown): GroupDetail | null {
  const groupId = isRow(data) ? str(data.group_id) : null;
  if (!isRow(data) || !groupId) return null;
  return {
    groupId,
    doses: list(data.doses_today, parseDose),
    checkins: list(data.checkins_7d, parseDay),
    openAlerts: list(data.open_alerts, parseGroupAlert),
    team: list(data.team, parseMember),
    shifts: list(data.shifts, parseShift),
    visits: list(data.visits, parseVisit),
  };
}

/** The only clinical read of a single group. Every call is written to the audit log by the server. */
export const fetchGroupDetail = (groupId: string): Promise<OrgResult<GroupDetail>> =>
  run(() => getSupabase().rpc("console_group_detail", { p_group_id: groupId }), parseGroupDetail);
