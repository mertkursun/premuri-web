import { LOAD_LEVELS, LOAD_REASONS, type LoadAbsence, type LoadRow, type LoadSettings, type LoadThresholds, type StaffLoad } from "../types/load";
import { done, hasOnly, isRow, num, numeric, oneOf, run, str, strict, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/**
 * Staff load (gap plan G15; `20270120000004_org_staff_load.sql`). The parsers are the only place that knows the
 * server's names; an answer with an unknown field or level is a failure, so the screen never shows a number it did
 * not understand.
 */
const SETTING_KEYS = ["weekly_hours_high", "weekly_hours_over", "patients_high", "patients_over", "night_ratio_high", "min_rest_hours", "night_from", "night_to"] as const;
const ROW_KEYS = [
  "member_id", "full_name", "role", "assigned_groups", "shift_minutes", "night_minutes", "weekend_minutes", "peak_week_minutes", "visits_completed", "visits_missed",
  "visits_auto_closed", "dose_records", "open_alerts", "longest_streak_days", "shortest_rest_hours", "level", "level_reasons", "is_unavailable", "absence", "team_ids",
] as const;
const LOAD_KEYS = ["from", "to", "timezone", "today", "has_shifts", "settings", "rows", "is_truncated"] as const;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const day = (value: unknown): string | null => (typeof value === "string" && DAY.test(value) ? value : null);
const clock = (value: unknown): string | null => (typeof value === "string" && CLOCK.test(value) ? value : null);
/** A number, or null where the server says "not measured"; anything else is not understood. */
const optional = (value: unknown): number | null | undefined => (value === null || value === undefined ? null : (numeric(value) ?? undefined));
const strings = (value: unknown): string[] | null => (Array.isArray(value) && value.every((item) => typeof item === "string" && item !== "") ? (value as string[]) : null);

function parseSettings(r: unknown): LoadSettings | null {
  if (!isRow(r) || !hasOnly(r, SETTING_KEYS)) return null;
  const [weeklyHoursHigh, weeklyHoursOver, patientsHigh, patientsOver, minRestHours] = [num(r.weekly_hours_high), num(r.weekly_hours_over), num(r.patients_high), num(r.patients_over), num(r.min_rest_hours)];
  const nightRatioHigh = numeric(r.night_ratio_high);
  const nightFrom = clock(r.night_from);
  const nightTo = clock(r.night_to);
  if (weeklyHoursHigh === null || weeklyHoursOver === null || patientsHigh === null || patientsOver === null || minRestHours === null || nightRatioHigh === null || !nightFrom || !nightTo) return null;
  return { weeklyHoursHigh, weeklyHoursOver, patientsHigh, patientsOver, nightRatioHigh, minRestHours, nightFrom, nightTo };
}

function parseAbsence(r: unknown): LoadAbsence | null | undefined {
  if (r === null || r === undefined) return null;
  if (!isRow(r) || !hasOnly(r, ["id", "starts_on", "ends_on"])) return undefined;
  const id = str(r.id);
  const startsOn = day(r.starts_on);
  const endsOn = day(r.ends_on);
  return id && startsOn && endsOn ? { id, startsOn, endsOn } : undefined;
}

function parseRow(r: Row): LoadRow | null {
  const memberId = str(r.member_id);
  const role = str(r.role);
  const level = oneOf(LOAD_LEVELS, r.level);
  const reasons = strings(r.level_reasons);
  const levelReasons = reasons?.flatMap((reason) => oneOf(LOAD_REASONS, reason) ?? []);
  const teamIds = strings(r.team_ids);
  const absence = parseAbsence(r.absence);
  const assignedGroups = num(r.assigned_groups);
  const visitsCompleted = num(r.visits_completed);
  const visitsMissed = num(r.visits_missed);
  const visitsAutoClosed = num(r.visits_auto_closed);
  const doseRecords = num(r.dose_records);
  const openAlerts = num(r.open_alerts);
  const shiftMinutes = optional(r.shift_minutes);
  const nightMinutes = optional(r.night_minutes);
  const weekendMinutes = optional(r.weekend_minutes);
  const peakWeekMinutes = optional(r.peak_week_minutes);
  const longestStreakDays = optional(r.longest_streak_days);
  const shortestRestHours = optional(r.shortest_rest_hours);
  if (!hasOnly(r, ROW_KEYS) || !memberId || !role || !level || !reasons || !levelReasons || levelReasons.length !== reasons.length || !teamIds || absence === undefined || typeof r.is_unavailable !== "boolean") return null;
  if (assignedGroups === null || visitsCompleted === null || visitsMissed === null || visitsAutoClosed === null || doseRecords === null || openAlerts === null) return null;
  if (shiftMinutes === undefined || nightMinutes === undefined || weekendMinutes === undefined || peakWeekMinutes === undefined || longestStreakDays === undefined || shortestRestHours === undefined) return null;
  return {
    memberId, role, level, levelReasons, teamIds, absence, assignedGroups, visitsCompleted, visitsMissed, visitsAutoClosed, doseRecords, openAlerts,
    shiftMinutes, nightMinutes, weekendMinutes, peakWeekMinutes, longestStreakDays, shortestRestHours,
    fullName: str(r.full_name),
    isUnavailable: r.is_unavailable,
  };
}

export function parseStaffLoad(data: unknown): StaffLoad | null {
  if (!isRow(data) || !hasOnly(data, LOAD_KEYS) || typeof data.has_shifts !== "boolean" || typeof data.is_truncated !== "boolean") return null;
  const from = day(data.from);
  const to = day(data.to);
  const today = day(data.today);
  const timeZone = str(data.timezone);
  const settings = parseSettings(data.settings);
  const rows = strict(data.rows, parseRow);
  if (!from || !to || !today || !timeZone || !settings || !rows) return null;
  return { from, to, today, timeZone, settings, rows, hasShifts: data.has_shifts, isTruncated: data.is_truncated };
}

/** Every read is one `staff_load_read` audit row: call it for a range the user chose, never on a timer. At most 31 days. */
export const fetchStaffLoad = (orgId: string, from: string, to: string): Promise<OrgResult<StaffLoad>> =>
  run(() => getSupabase().rpc("console_staff_load", { p_org_id: orgId, p_from: from, p_to: to }), parseStaffLoad);

export const saveLoadSettings = (orgId: string, thresholds: LoadThresholds): Promise<OrgResult<true>> =>
  run(
    () =>
      getSupabase().rpc("org_save_load_settings", {
        p_org_id: orgId,
        p_weekly_hours_high: thresholds.weeklyHoursHigh,
        p_weekly_hours_over: thresholds.weeklyHoursOver,
        p_patients_high: thresholds.patientsHigh,
        p_patients_over: thresholds.patientsOver,
        p_night_ratio_high: thresholds.nightRatioHigh,
        p_min_rest_hours: thresholds.minRestHours,
      }),
    done,
  );

/** No reason is asked and none is stored: two dates only. */
export const setAbsence = (memberId: string, startsOn: string, endsOn: string): Promise<OrgResult<true>> =>
  run(() => getSupabase().rpc("org_set_absence", { p_member_id: memberId, p_starts_on: startsOn, p_ends_on: endsOn }), done);

export const clearAbsence = (absenceId: string): Promise<OrgResult<true>> => run(() => getSupabase().rpc("org_clear_absence", { p_absence_id: absenceId }), done);
