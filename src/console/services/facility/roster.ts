import type { ShiftTemplate, UnitShift, WeekCopy } from "../../types/facility";
import { isRow, list, num, runPaged, str, type PagedResult, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { anything, idOf, runFacility } from "./call";

/** Unit roster (CARE-HOME-API §5). Templates and shifts are read from their tables; the five functions write. */
function parseTemplate(r: Row): ShiftTemplate | null {
  const id = str(r.id);
  const facilityId = str(r.facility_id);
  const name = str(r.name);
  const start = str(r.start_time);
  const durationMin = num(r.duration_min);
  if (!id || !facilityId || !name || !start || !/^\d{2}:\d{2}/.test(start) || durationMin === null) return null;
  return { id, facilityId, name, startTime: start.slice(0, 5), durationMin, colorKey: str(r.color_key) ?? "neutral" };
}
export const fetchTemplates = (orgId: string): Promise<PagedResult<ShiftTemplate>> =>
  runPaged((from, to) => getSupabase().from("org_shift_templates").select("id, facility_id, name, start_time, duration_min, color_key").eq("org_id", orgId).order("start_time").order("id").range(from, to), parseTemplate);

export function parseShift(r: Row): UnitShift | null {
  const id = str(r.id);
  const unitId = str(r.unit_id);
  const startsAt = str(r.starts_at);
  const endsAt = str(r.ends_at);
  if (!id || !unitId || !startsAt || !endsAt) return null;
  return { id, unitId, userId: str(r.caregiver_user_id), nameOnRecord: str(r.caregiver_name_snapshot), templateId: str(r.template_id), startsAt, endsAt, isLead: r.is_lead === true };
}
/** Scheduled shifts of a unit that touch `[from, to)`. */
export const fetchUnitShifts = (orgId: string, unitId: string, from: string, to: string): Promise<PagedResult<UnitShift>> =>
  runPaged(
    (first, last) =>
      getSupabase().from("org_unit_shifts").select("id, unit_id, caregiver_user_id, caregiver_name_snapshot, template_id, starts_at, ends_at, is_lead")
        .eq("org_id", orgId).eq("unit_id", unitId).eq("status", "scheduled").lt("starts_at", to).gt("ends_at", from).order("starts_at").order("id").range(first, last),
    parseShift,
  );

export interface TemplateInput { id: string | null; name: string; startTime: string; durationMin: number }
export const saveTemplate = (facilityId: string, input: TemplateInput): Promise<OrgResult<string>> =>
  runFacility(() => getSupabase().rpc("org_shift_template_save", { p_facility_id: facilityId, p_template_id: input.id, p_name: input.name, p_start_time: input.startTime, p_duration_min: input.durationMin }), idOf("template_id"));
export const deleteTemplate = (templateId: string): Promise<OrgResult<true>> =>
  runFacility(() => getSupabase().rpc("org_shift_template_delete", { p_template_id: templateId }), anything);

export interface ShiftInput { memberId: string; startsAt: string; endsAt: string; templateId: string | null; isLead: boolean }
/** A person may hold one shift at a time across units and home care: ORG_SHIFT_OVERLAP. */
export const createUnitShift = (unitId: string, input: ShiftInput): Promise<OrgResult<string>> =>
  runFacility(
    () => getSupabase().rpc("org_unit_shift_create", { p_unit_id: unitId, p_member_id: input.memberId, p_starts_at: input.startsAt, p_ends_at: input.endsAt, p_template_id: input.templateId, p_is_lead: input.isLead }),
    idOf("shift_id"),
  );
/** A shift whose duty session is open cannot be cancelled: DUTY_ALREADY_OPEN. */
export const cancelUnitShift = (shiftId: string): Promise<OrgResult<true>> =>
  runFacility(() => getSupabase().rpc("org_unit_shift_cancel", { p_shift_id: shiftId }), anything);

function parseCopy(data: unknown): WeekCopy | null {
  if (!isRow(data)) return null;
  const created = num(data.created);
  if (created === null) return null;
  const skipped = list(data.skipped, (row) => {
    const shiftId = str(row.shift_id);
    return shiftId ? { shiftId, reason: str(row.reason) ?? "" } : null;
  });
  return { created, skipped };
}
/** Copies the week that starts on `from` (a local day, yyyy-mm-dd) to the week that starts on `to`; shifts that cannot be placed are listed, not forced. */
export const copyUnitWeek = (unitId: string, from: string, to: string): Promise<OrgResult<WeekCopy>> =>
  runFacility(() => getSupabase().rpc("org_unit_week_copy", { p_unit_id: unitId, p_from: from, p_to: to }), parseCopy);
