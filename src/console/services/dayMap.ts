import type { DayMap, MapStop, VisitMapState } from "../types/dayMap";
import { isRow, num, run, str, strict, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/**
 * The day's visits on a map (CARE-HOME-API §13.1, `20270205000004`). Owner and manager only; every call writes a
 * `geo_read` audit row, so it is made on a click and never repeated on its own. The coordinates are never logged,
 * stored or put in an address.
 */
const inRange = (value: number | null, limit: number): value is number => value !== null && Math.abs(value) <= limit;
function parseStop(r: Row): MapStop | null {
  const shiftId = str(r.shift_id);
  const patientName = str(r.patient_display_name);
  const startsAt = str(r.starts_at);
  const endsAt = str(r.ends_at);
  const lat = num(r.lat);
  const lng = num(r.lng);
  if (!shiftId || !patientName || !startsAt || !endsAt || !inRange(lat, 90) || !inRange(lng, 180)) return null;
  return { shiftId, patientName, startsAt, endsAt, lat, lng, seq: num(r.seq) ?? 0, caregiverUserId: str(r.caregiver_user_id), caregiverName: str(r.caregiver_name) };
}
/** `null` from the server (switch off, or no general permission) is an answer of its own: no map. */
export function parseDayMap(data: unknown): DayMap | "off" | null {
  if (data === null) return "off";
  if (!isRow(data)) return null;
  const day = str(data.day);
  const stops = strict(data.stops, parseStop);
  if (!day || !stops || (data.status !== "ok" && data.status !== "limited")) return null;
  return { day, stops, isLimited: data.status === "limited", timeZone: str(data.timezone) ?? "UTC", precisionM: num(data.precision_m), isTruncated: data.is_truncated === true, withoutGeo: num(data.without_geo) ?? 0 };
}
export const fetchDayMap = (orgId: string, day: string, caregiverUserId: string | null): Promise<OrgResult<DayMap | "off">> =>
  run(() => getSupabase().rpc("console_day_map", { p_org_id: orgId, p_day: day, p_caregiver_user_id: caregiverUserId }), parseDayMap);

export function parseVisitMapState(data: unknown): VisitMapState | null {
  if (!isRow(data) || typeof data.is_allowed !== "boolean" || typeof data.visit_map_enabled !== "boolean") return null;
  return { isAllowed: data.is_allowed, isEnabled: data.visit_map_enabled, canEdit: data.can_edit === true, canView: data.can_view === true };
}
export const fetchVisitMapState = (orgId: string): Promise<OrgResult<VisitMapState>> =>
  run(() => getSupabase().rpc("org_visit_map_state", { p_org_id: orgId }), parseVisitMapState);

/** The owner only. */
export const setVisitMap = (orgId: string, isEnabled: boolean): Promise<OrgResult<true>> =>
  run(() => getSupabase().rpc("org_set_visit_map", { p_org_id: orgId, p_enabled: isEnabled }), (data) => (isRow(data) ? true : null));
