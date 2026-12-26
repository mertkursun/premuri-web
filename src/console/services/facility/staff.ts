import { CAPABILITIES, CLINICAL_TITLES, type CapabilitySet, type ClinicalTitle, type CoordinatorUnit, type StaffCapabilityRow, type StaffTitle, type UnitStaffLink } from "../../types/facility";
import { isRow, num, oneOf, runPaged, str, type PagedResult, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { anything, runFacility } from "./call";

/** Unit staff, clinical titles and capabilities (CARE-HOME-API §4). Console roles read the tables; the functions write. */
const parseLink = (r: Row): UnitStaffLink | null => {
  const unitId = str(r.unit_id);
  const memberId = str(r.org_member_id);
  return unitId && memberId ? { unitId, memberId } : null;
};
export const fetchUnitStaff = (orgId: string): Promise<PagedResult<UnitStaffLink>> =>
  runPaged((from, to) => getSupabase().from("org_unit_staff").select("unit_id, org_member_id").eq("org_id", orgId).order("unit_id").order("org_member_id").range(from, to), parseLink);

const parseTitle = (r: Row): StaffTitle | null => {
  const memberId = str(r.id);
  return memberId ? { memberId, title: oneOf(CLINICAL_TITLES, r.clinical_title) } : null;
};
export const fetchTitles = (orgId: string): Promise<PagedResult<StaffTitle>> =>
  runPaged((from, to) => getSupabase().from("org_members").select("id, clinical_title").eq("org_id", orgId).order("id").range(from, to), parseTitle);

const parseCapabilityRow = (r: Row): StaffCapabilityRow | null => {
  const memberId = str(r.org_member_id);
  if (!memberId) return null;
  const capabilities = Object.fromEntries(CAPABILITIES.map((key) => [key, r[key] === true])) as CapabilitySet;
  return { memberId, capabilities };
};
/** Only members whose capabilities were set by hand have a row; the others follow their title's defaults. */
export const fetchCapabilities = (orgId: string): Promise<PagedResult<StaffCapabilityRow>> =>
  runPaged((from, to) => getSupabase().from("org_staff_capabilities").select(`org_member_id, ${CAPABILITIES.join(", ")}`).eq("org_id", orgId).order("org_member_id").range(from, to), parseCapabilityRow);

const parseScope = (r: Row): CoordinatorUnit | null => {
  const memberId = str(r.org_member_id);
  const unitId = str(r.unit_id);
  return memberId && unitId ? { memberId, unitId } : null;
};
/** A coordinator without a row here sees the whole organisation. */
export const fetchCoordinatorUnits = (orgId: string): Promise<PagedResult<CoordinatorUnit>> =>
  runPaged((from, to) => getSupabase().from("org_member_units").select("org_member_id, unit_id").eq("org_id", orgId).order("org_member_id").order("unit_id").range(from, to), parseScope);

export const assignUnitStaff = (unitId: string, memberId: string): Promise<OrgResult<true>> =>
  runFacility(() => getSupabase().rpc("org_unit_staff_assign", { p_unit_id: unitId, p_member_id: memberId }), anything);

/** Coming shifts of the person in that unit are cancelled with the removal; the answer says how many. */
export const removeUnitStaff = (unitId: string, memberId: string): Promise<OrgResult<{ shiftsCancelled: number }>> =>
  runFacility(() => getSupabase().rpc("org_unit_staff_remove", { p_unit_id: unitId, p_member_id: memberId }), (data) => (isRow(data) ? { shiftsCancelled: num(data.shifts_cancelled) ?? 0 } : null));

export const setStaffTitle = (memberId: string, title: ClinicalTitle | null): Promise<OrgResult<true>> =>
  runFacility(() => getSupabase().rpc("org_staff_set_title", { p_member_id: memberId, p_title: title }), anything);

/** `null` puts the person back on the defaults of the title. */
export const setStaffCapabilities = (memberId: string, capabilities: CapabilitySet | null): Promise<OrgResult<true>> =>
  runFacility(() => getSupabase().rpc("org_staff_set_capabilities", { p_member_id: memberId, p_capabilities: capabilities }), anything);

/** An empty list = the whole organisation. */
export const setCoordinatorUnits = (memberId: string, unitIds: readonly string[]): Promise<OrgResult<true>> =>
  runFacility(() => getSupabase().rpc("org_coordinator_set_units", { p_member_id: memberId, p_unit_ids: [...unitIds] }), anything);
