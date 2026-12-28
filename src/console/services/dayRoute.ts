import { KM_BANDS, type DayRoute, type RouteCarer, type RouteLeg, type RouteStop } from "../types/homeGaps2";
import { isRow, num, oneOf, run, str, strict, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/** The order of a day's visits per carer with the distance band between them (CARE-HOME-API §12.10). No coordinate, no map. */
function parseLeg(value: unknown): RouteLeg | null {
  if (!isRow(value)) return null;
  return { kmBand: oneOf(KM_BANDS, value.km_band), gapMinutes: num(value.gap_minutes), isTight: value.is_tight === true };
}
function parseStop(r: Row): RouteStop | null {
  const shiftId = str(r.shift_id);
  const patientName = str(r.patient_display_name);
  const startsAt = str(r.starts_at);
  const endsAt = str(r.ends_at);
  return shiftId && patientName && startsAt && endsAt ? { shiftId, patientName, startsAt, endsAt, groupId: str(r.group_id), areaLabel: str(r.area_label), hasGeo: r.has_geo === true, leg: parseLeg(r.leg) } : null;
}
function parseCarer(r: Row): RouteCarer | null {
  const userId = str(r.user_id);
  const stops = strict(r.stops, parseStop);
  return userId && stops ? { userId, stops, name: str(r.name) } : null;
}
export function parseDayRoute(data: unknown): DayRoute | null {
  if (!isRow(data)) return null;
  const day = str(data.day);
  const caregivers = strict(data.caregivers, parseCarer);
  return day && caregivers ? { day, caregivers, timeZone: str(data.timezone) ?? "UTC" } : null;
}
export const fetchDayRoute = (orgId: string, day: string, caregiverUserId: string | null): Promise<OrgResult<DayRoute>> =>
  run(() => getSupabase().rpc("console_day_route", { p_org_id: orgId, p_day: day, p_caregiver_user_id: caregiverUserId }), parseDayRoute);
