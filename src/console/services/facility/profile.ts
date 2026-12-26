import { CARE_PROFILES, FACILITY_KINDS, FAMILY_VIEWS, OVERRIDE_MODULES, SERVICE_TYPES, type FacilityProfile, type ModuleOverrides, type ResidentCare, type ServiceType, type UnitService } from "../../types/facility";
import { isRow, num, oneOf, run, runPaged, str, type PagedResult, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { anything, runFacility } from "./call";

/**
 * The columns of `20270201000014` (CARE-HOME-API §6, §10), read apart from the older columns and through the shared
 * reader: a database without them fails this read only, and the screens that worked before keep working.
 */
const hhmm = (value: unknown): string | null => (typeof value === "string" && /^\d{2}:\d{2}/.test(value) ? value.slice(0, 5) : null);

/** Keeps only `{ profile: { module: true } }` cells the console knows; anything else is dropped, never sent back. */
export function parseOverrides(value: unknown): ModuleOverrides {
  if (!isRow(value)) return {};
  return Object.fromEntries(
    CARE_PROFILES.flatMap((profile) => {
      const cells = value[profile];
      if (!isRow(cells)) return [];
      const open = OVERRIDE_MODULES.filter((module) => cells[module] === true);
      return open.length > 0 ? [[profile, Object.fromEntries(open.map((module) => [module, true]))]] : [];
    }),
  );
}

export function parseFacilityProfile(r: Row): FacilityProfile | null {
  const kind = oneOf(FACILITY_KINDS, r.kind);
  const seenDeadline = hhmm(r.seen_deadline);
  const nightCheckTime = hhmm(r.night_check_time);
  return kind && seenDeadline && nightCheckTime ? { kind, seenDeadline, nightCheckTime, moduleOverrides: parseOverrides(r.module_overrides) } : null;
}
const first = <T,>(parse: (row: Row) => T | null) => (data: unknown): T | null => (Array.isArray(data) && isRow(data[0]) ? parse(data[0]) : null);

export const fetchFacilityProfile = (facilityId: string): Promise<OrgResult<FacilityProfile>> =>
  run(() => getSupabase().from("org_facilities").select("id, kind, seen_deadline, night_check_time, module_overrides").eq("id", facilityId), first(parseFacilityProfile));

export function parseUnitService(r: Row): UnitService | null {
  const unitId = str(r.id);
  const serviceType = oneOf(SERVICE_TYPES, r.service_type);
  return unitId && serviceType ? { unitId, serviceType, ratioLimit: num(r.ratio_limit) } : null;
}
export const fetchUnitServices = (orgId: string): Promise<PagedResult<UnitService>> =>
  runPaged((from, to) => getSupabase().from("org_units").select("id, service_type, ratio_limit").eq("org_id", orgId).order("id").range(from, to), parseUnitService);

/** Owner and manager; the ratio limit follows the service type on the server. */
export const setUnitServiceType = (unitId: string, serviceType: ServiceType): Promise<OrgResult<true>> =>
  runFacility(() => getSupabase().rpc("org_unit_set_service_type", { p_unit_id: unitId, p_service_type: serviceType }), anything);

export function parseResidentCare(r: Row): ResidentCare | null {
  const careProfile = oneOf(CARE_PROFILES, r.care_profile);
  if (!careProfile) return null;
  /* `summary` is the column default; a word this client does not know is shown as the closed side, never as `full`. */
  const familyView = oneOf(FAMILY_VIEWS, r.family_view) ?? (r.family_view === null || r.family_view === undefined ? "summary" : "none");
  return { careProfile, wanderRisk: r.wander_risk === true, notifyFamilyOnSos: r.notify_family_on_sos === true, familyView, checkinEnabled: r.checkin_enabled === true };
}
export const fetchResidentCare = (orgPatientId: string): Promise<OrgResult<ResidentCare>> =>
  run(() => getSupabase().from("org_residents").select("org_patient_id, care_profile, wander_risk, notify_family_on_sos, family_view, checkin_enabled").eq("org_patient_id", orgPatientId), first(parseResidentCare));
