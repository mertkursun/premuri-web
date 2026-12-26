import type { Bed, Facility, FacilityKind, ModuleOverrides, Room, Structure, Unit, UnitKind, BedStatus } from "../../types/facility";
import { BED_STATUSES, UNIT_KINDS } from "../../types/facility";
import { isRow, num, oneOf, runPaged, str, type PagedResult, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { anything, idOf, runFacility } from "./call";

/** Facility, units, rooms and beds (CARE-HOME-API §2, §6): console roles read the four tables, the functions write. */
const hhmm = (value: unknown): string | null => (typeof value === "string" && /^\d{2}:\d{2}/.test(value) ? value.slice(0, 5) : null);

export function parseFacility(r: Row): Facility | null {
  const id = str(r.id);
  const name = str(r.name);
  const capacity = num(r.capacity);
  if (!id || !name || capacity === null) return null;
  const times = Array.isArray(r.round_times) ? r.round_times.flatMap((item) => hhmm(item) ?? []) : [];
  return { id, name, capacity, licenseRef: str(r.license_ref), timeZone: str(r.timezone) ?? "Europe/Istanbul", roundTimes: times, roundGraceMin: num(r.round_grace_min) ?? 60, isClosed: r.status === "closed" };
}
export function parseUnit(r: Row): Unit | null {
  const id = str(r.id);
  const facilityId = str(r.facility_id);
  const name = str(r.name);
  if (!id || !facilityId || !name) return null;
  return { id, facilityId, name, kind: oneOf(UNIT_KINDS, r.kind) ?? "floor", defaultCareLevel: str(r.default_care_level), sortOrder: num(r.sort_order) ?? 0, isArchived: str(r.archived_at) !== null };
}
export function parseRoom(r: Row): Room | null {
  const id = str(r.id);
  const unitId = str(r.unit_id);
  const name = str(r.name);
  return id && unitId && name ? { id, unitId, name, capacity: num(r.capacity) ?? 1, sortOrder: num(r.sort_order) ?? 0 } : null;
}
export function parseBed(r: Row): Bed | null {
  const id = str(r.id);
  const roomId = str(r.room_id);
  const label = str(r.label);
  const status = oneOf(BED_STATUSES, r.status);
  return id && roomId && label && status ? { id, roomId, label, status } : null;
}

export const fetchFacilities = (orgId: string): Promise<PagedResult<Facility>> =>
  runPaged((from, to) => getSupabase().from("org_facilities").select("id, name, capacity, license_ref, timezone, round_times, round_grace_min, status").eq("org_id", orgId).order("created_at").order("id").range(from, to), parseFacility);
const fetchUnits = (orgId: string): Promise<PagedResult<Unit>> =>
  runPaged((from, to) => getSupabase().from("org_units").select("id, facility_id, name, kind, default_care_level, sort_order, archived_at").eq("org_id", orgId).order("sort_order").order("id").range(from, to), parseUnit);
const fetchRooms = (orgId: string): Promise<PagedResult<Room>> =>
  runPaged((from, to) => getSupabase().from("org_rooms").select("id, unit_id, name, capacity, sort_order").eq("org_id", orgId).order("sort_order").order("id").range(from, to), parseRoom);
const fetchBeds = (orgId: string): Promise<PagedResult<Bed>> =>
  runPaged((from, to) => getSupabase().from("org_beds").select("id, room_id, label, status").eq("org_id", orgId).order("label").order("id").range(from, to), parseBed);

/** Units, rooms and beds of one facility (archived units included), read side by side. */
export async function fetchStructure(orgId: string, facilityId: string): Promise<OrgResult<Structure>> {
  const [units, rooms, beds] = await Promise.all([fetchUnits(orgId), fetchRooms(orgId), fetchBeds(orgId)]);
  if (!units.ok) return units;
  if (!rooms.ok) return rooms;
  if (!beds.ok) return beds;
  const ownUnits = units.data.filter((unit) => unit.facilityId === facilityId);
  const ownRooms = rooms.data.filter((room) => ownUnits.some((unit) => unit.id === room.unitId));
  return { ok: true, data: { units: ownUnits, rooms: ownRooms, beds: beds.data.filter((bed) => ownRooms.some((room) => room.id === bed.roomId)) } };
}

export interface FacilityInput { name: string; capacity: number; licenseRef: string | null }
export const createFacility = (orgId: string, input: FacilityInput): Promise<OrgResult<string>> =>
  runFacility(() => getSupabase().rpc("org_facility_create", { p_org_id: orgId, p_name: input.name, p_capacity: input.capacity, p_license_ref: input.licenseRef }), idOf("facility_id"));

/** Any subset of the keys; `kind`, the two times and `module_overrides` are those of `20270201000014`. */
export interface FacilityPatch { name?: string; capacity?: number; license_ref?: string | null; round_times?: string[]; round_grace_min?: number; kind?: FacilityKind; seen_deadline?: string; night_check_time?: string; module_overrides?: ModuleOverrides }
export const updateFacility = (facilityId: string, patch: FacilityPatch): Promise<OrgResult<true>> =>
  runFacility(() => getSupabase().rpc("org_facility_update", { p_facility_id: facilityId, p_patch: patch }), anything);

/** `defaultCareLevel` on an existing unit: null keeps the stored value, an empty string clears it (`…13`). A new unit: null = none. */
export interface UnitInput { id: string | null; name: string; kind: UnitKind; defaultCareLevel: string | null; sortOrder: number }
export const saveUnit = (facilityId: string, input: UnitInput): Promise<OrgResult<string>> =>
  runFacility(() => getSupabase().rpc("org_unit_save", { p_facility_id: facilityId, p_unit_id: input.id, p_name: input.name, p_kind: input.kind, p_default_care_level: input.defaultCareLevel, p_sort_order: input.sortOrder }), idOf("unit_id"));

/** What archiving took with it: staff rows removed, coming shifts cancelled. */
export interface ArchiveResult { staffRemoved: number; shiftsCancelled: number }
const parseArchive = (data: unknown): ArchiveResult | null => (isRow(data) ? { staffRemoved: num(data.staff_removed) ?? 0, shiftsCancelled: num(data.shifts_cancelled) ?? 0 } : null);
export const archiveUnit = (unitId: string, isArchived: boolean): Promise<OrgResult<ArchiveResult>> =>
  runFacility(() => getSupabase().rpc("org_unit_archive", { p_unit_id: unitId, p_is_archived: isArchived }), parseArchive);

export interface RoomInput { id: string | null; name: string; capacity: number; sortOrder: number }
export const saveRoom = (unitId: string, input: RoomInput): Promise<OrgResult<string>> =>
  runFacility(() => getSupabase().rpc("org_room_save", { p_unit_id: unitId, p_room_id: input.id, p_name: input.name, p_capacity: input.capacity, p_sort_order: input.sortOrder }), idOf("room_id"));

export interface BedInput { id: string | null; label: string; status: BedStatus }
export const saveBed = (roomId: string, input: BedInput): Promise<OrgResult<string>> =>
  runFacility(() => getSupabase().rpc("org_bed_save", { p_room_id: roomId, p_bed_id: input.id, p_label: input.label, p_status: input.status }), idOf("bed_id"));

/** A room or bed that never had a stay; one that had answers FACILITY_IN_USE. */
export const deleteStructure = (kind: "room" | "bed", id: string): Promise<OrgResult<true>> =>
  runFacility(() => getSupabase().rpc("org_structure_delete", { p_kind: kind, p_id: id }), anything);
