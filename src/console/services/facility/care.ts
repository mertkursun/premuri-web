import { RESIDENT_STATUSES } from "../../types/facility";
import { CARE_CATEGORIES, CARE_MEALS, CARE_OUTCOMES, type CareCategory, type CareCounts, type CareDay, type CareLog, type CarePlan, type CarePlanInput, type CarePlanItem, type CareResident } from "../../types/facilityGaps2";
import { isRow, num, oneOf, str, strict, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { anything, idOf, runFacilityMed } from "./call";

/** Care plan and the care records of a day (CARE-HOME-API §12.4). The console reads the records; staff write them in the app. */
function parseCounts(value: unknown): CareCounts | null {
  if (!isRow(value)) return null;
  const [planned, done, partial, refused, notDone] = [value.planned, value.done, value.partial, value.refused, value.not_done].map(num);
  if (planned == null || done == null || partial == null || refused == null || notDone == null) return null;
  return { planned, done, partial, refused, notDone, totalMl: num(value.total_ml), targetMl: num(value.target_ml) };
}

function parseLog(r: Row): CareLog | null {
  const id = str(r.id);
  const category = oneOf(CARE_CATEGORIES, r.category);
  const outcome = oneOf(CARE_OUTCOMES, r.outcome);
  const recordedAt = str(r.recorded_at);
  if (!id || !category || !outcome || !recordedAt) return null;
  return { id, category, outcome, recordedAt, planItemId: str(r.plan_item_id), title: str(r.title), meal: oneOf(CARE_MEALS, r.meal), amountMl: num(r.amount_ml), note: str(r.note), recorderName: str(r.recorder_name), isVoided: r.is_voided === true };
}

const parseResident = (unitId: string, unitName: string | null) => (r: Row): CareResident | null => {
  const orgPatientId = str(r.org_patient_id);
  const displayName = str(r.display_name);
  const status = oneOf(RESIDENT_STATUSES, r.status);
  const cells = isRow(r.categories) ? r.categories : {};
  const counts = CARE_CATEGORIES.map((category) => [category, parseCounts(cells[category])] as const);
  const logs = strict(r.logs, parseLog);
  if (!orgPatientId || !displayName || !status || !logs || counts.some(([, value]) => value === null)) return null;
  return { orgPatientId, displayName, status, unitId, unitName, logs, roomName: str(r.room_name), bedLabel: str(r.bed_label), categories: Object.fromEntries(counts) as Record<CareCategory, CareCounts> };
};

/** The units of the answer flattened: one row per resident, in the server's order. */
export function parseCareDay(data: unknown): CareDay | null {
  if (!isRow(data) || !Array.isArray(data.units)) return null;
  const day = str(data.day);
  const today = str(data.today);
  const units = data.units.map((unit) => (isRow(unit) && str(unit.unit_id) ? strict(unit.residents, parseResident(str(unit.unit_id) ?? "", str(unit.unit_name))) : null));
  if (!day || !today || units.some((unit) => unit === null)) return null;
  return { day, today, timeZone: str(data.timezone) ?? "UTC", residents: units.flatMap((unit) => unit ?? []) };
}

/** One audit row per call. `day` null asks for the facility's today. */
export const fetchCareDay = (facilityId: string, unitId: string | null, day: string | null): Promise<OrgResult<CareDay>> =>
  runFacilityMed(() => getSupabase().rpc("org_facility_care_day", { p_facility_id: facilityId, p_unit_id: unitId, p_day: day }), parseCareDay);

function parsePlanItem(r: Row): CarePlanItem | null {
  const id = str(r.id);
  const category = oneOf(CARE_CATEGORIES, r.category);
  const title = str(r.title);
  const timesPerDay = num(r.times_per_day);
  return id && category && title && timesPerDay !== null ? { id, category, title, timesPerDay, targetMl: num(r.target_ml), note: str(r.note), isActive: r.is_active === true, archivedAt: str(r.archived_at) } : null;
}
export function parseCarePlan(data: unknown): CarePlan | null {
  if (!isRow(data)) return null;
  const orgPatientId = str(data.org_patient_id);
  const items = strict(data.items, parsePlanItem);
  return orgPatientId && items ? { orgPatientId, items, canEdit: data.can_edit === true } : null;
}
export const fetchCarePlan = (orgPatientId: string): Promise<OrgResult<CarePlan>> =>
  runFacilityMed(() => getSupabase().rpc("org_care_plan", { p_org_patient_id: orgPatientId }), parseCarePlan);

/** `target_ml` goes with a fluid item only; the category of a saved item never changes on the server. */
export const carePlanPayload = (input: CarePlanInput): Record<string, unknown> => ({
  category: input.category, title: input.title, times_per_day: input.timesPerDay,
  ...(input.category === "fluid" && input.targetMl !== null ? { target_ml: input.targetMl } : {}),
  ...(input.note ? { note: input.note } : {}),
});
/** `itemId` null makes a new item. */
export const saveCarePlanItem = (orgPatientId: string, itemId: string | null, input: CarePlanInput): Promise<OrgResult<string>> =>
  runFacilityMed(() => getSupabase().rpc("org_care_plan_item_save", { p_org_patient_id: orgPatientId, p_item_id: itemId, p_item: carePlanPayload(input) }), idOf("id"));
/** The records made for the item stay. */
export const archiveCarePlanItem = (itemId: string): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("org_care_plan_item_archive", { p_item_id: itemId }), anything);
