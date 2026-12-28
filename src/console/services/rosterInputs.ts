import type { Member, RosterInputs, Shift } from "../lib/suggest/types";
import { isRow, list, num, numeric, run, str, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);

function member(r: Row): Member | null {
  const memberId = str(r.member_id);
  const userId = str(r.user_id);
  if (!memberId || !userId) return null;
  const absences = list(r.absences, (a) => { const from = str(a.from); const to = str(a.to); return from && to ? { from, to } : null; });
  return { memberId, userId, name: str(r.name) ?? "", teamIds: strings(r.team_ids), unitIds: strings(r.unit_ids), patientIds: strings(r.patient_ids), absences };
}

function shift(r: Row): Shift | null {
  const id = str(r.id);
  const start = Date.parse(str(r.starts_at) ?? "");
  const end = Date.parse(str(r.ends_at) ?? "");
  return id && Number.isFinite(start) && Number.isFinite(end) ? { id, memberId: str(r.member_id), patientId: str(r.org_patient_id), unitId: str(r.unit_id), start, end } : null;
}

/** A proposal is never built on half the facts: a missing list or setting means no answer at all. */
export function parseRosterInputs(data: unknown): RosterInputs | null {
  if (!isRow(data) || !isRow(data.settings)) return null;
  const { mode, staff, patients, units, templates, shifts } = data;
  const weekStart = str(data.week_start);
  const timeZone = str(data.timezone);
  const minRestHours = num(data.settings.min_rest_hours);
  const weeklyHoursHigh = num(data.settings.weekly_hours_high);
  const nightRatioHigh = numeric(data.settings.night_ratio_high);
  if ((mode !== "home" && mode !== "facility") || !weekStart || !timeZone || minRestHours === null || weeklyHoursHigh === null || nightRatioHigh === null) return null;
  if (![staff, patients, units, templates, shifts].every(Array.isArray)) return null;
  const members = list(staff, member);
  const read = list(shifts, shift);
  if (members.length !== (staff as unknown[]).length || read.length !== (shifts as unknown[]).length) return null;
  return {
    mode, weekStart, timeZone,
    settings: { minRestHours, weeklyHoursHigh, nightRatioHigh },
    staff: members,
    shifts: read,
    patients: list(patients, (r) => { const id = str(r.org_patient_id); const groupId = str(r.group_id); return id && groupId ? { id, groupId, name: str(r.name) ?? "", areaLabel: str(r.area_label), teamIds: strings(r.team_ids) } : null; }),
    units: list(units, (r) => { const id = str(r.unit_id); return id ? { id, name: str(r.name) ?? "", ratioLimit: num(r.ratio_limit), residents: num(r.residents) ?? 0 } : null; }),
    templates: list(templates, (r) => { const id = str(r.template_id); const startTime = str(r.start_time); const durationMin = num(r.duration_min); return id && startTime && durationMin ? { id, name: str(r.name) ?? "", startTime: startTime.slice(0, 5), durationMin } : null; }),
  };
}

export const fetchRosterInputs = (orgId: string, weekStart: string, facilityId: string | null): Promise<OrgResult<RosterInputs>> =>
  run(() => getSupabase().rpc("console_roster_inputs", { p_org_id: orgId, p_week_start: weekStart, p_facility_id: facilityId }), parseRosterInputs);
