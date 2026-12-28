import { isRow, list, num, run, str } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/** `console_patterns` (CONSOLE-AI-CONTRACT §12): counts only, never a person or a description. The server filters. */
export const SECTION_TYPES = ["home", "care_center", "rest_home", "unassigned"] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

const INCIDENT_CODES = ["fall", "injury", "missing", "medication_error", "other"] as const;
export const KIND_CODES: Record<SectionType, readonly string[]> = {
  home: ["sos", "checkin_missed"],
  care_center: INCIDENT_CODES,
  rest_home: [...INCIDENT_CODES, "return_overdue"],
  unassigned: INCIDENT_CODES,
};

/** `key`: the unit id or the kind / place code; null for an area or unit that was not set. */
export interface PatternRow { key: string | null; name: string | null; count: number }
export interface PatternSection {
  type: SectionType;
  facilityId: string | null;
  name: string | null;
  units: { id: string; name: string }[];
  areas: string[];
  total: number;
  isEnough: boolean;
  /** The count after the kind filter, which narrows the grid and the places only. */
  filteredTotal: number;
  isFilteredEnough: boolean;
  /** Monday to Sunday by six slots of four hours; empty when there is too little. */
  grid: number[][];
  byKind: PatternRow[];
  byUnit: PatternRow[];
  byPlace: PatternRow[];
  byArea: PatternRow[];
}
export interface Patterns { from: string; to: string; minRecords: number; sections: PatternSection[] }
export interface PatternFilter { facilityId: string | null; unitId: string | null; kind: string | null; area: string | null }
export const HOURS = 4;
export const two = (value: number): string => String(value % 24).padStart(2, "0");
export const slotRange = (slot: number): string => `${two(slot * HOURS)}.00–${two(slot * HOURS + HOURS)}.00`;
export const NO_FILTER: PatternFilter = { facilityId: null, unitId: null, kind: null, area: null };

const rows = (value: unknown, keyField: "id" | "code" | null): PatternRow[] =>
  list(value, (r) => { const count = num(r.count); return count === null ? null : { key: keyField ? str(r[keyField]) : str(r.name), name: str(r.name), count }; });

const readGrid = (value: unknown): number[][] =>
  Array.isArray(value) && value.length === 7 && value.every((day) => Array.isArray(day) && day.length === 6 && day.every((cell) => num(cell) !== null)) ? (value as number[][]) : [];

export function parsePatterns(data: unknown): Patterns | null {
  if (!isRow(data) || !Array.isArray(data.sections)) return null;
  const from = str(data.from);
  const to = str(data.to);
  if (!from || !to) return null;
  const sections = list(data.sections, (r) => {
    const type = SECTION_TYPES.find((item) => item === r.type);
    const total = num(r.total);
    if (!type || total === null) return null;
    return {
      type, total, facilityId: str(r.facility_id), name: str(r.name),
      units: list(r.units, (u) => { const id = str(u.id); return id ? { id, name: str(u.name) ?? "" } : null; }),
      areas: Array.isArray(r.areas) ? r.areas.filter((area): area is string => typeof area === "string") : [],
      isEnough: r.enough === true,
      filteredTotal: num(r.filtered_total) ?? total,
      isFilteredEnough: r.filtered_enough === true,
      grid: readGrid(r.grid),
      byKind: rows(r.by_kind, "code"), byUnit: rows(r.by_unit, "id"), byPlace: rows(r.by_place, "code"), byArea: rows(r.by_area, null),
    };
  });
  return { from, to, minRecords: num(data.min_records) ?? 5, sections };
}

export const fetchPatterns = (orgId: string, from: string, to: string, filter: PatternFilter): Promise<OrgResult<Patterns>> =>
  run(
    () => getSupabase().rpc("console_patterns", { p_org_id: orgId, p_from: from, p_to: to, p_facility_id: filter.facilityId, p_unit_id: filter.unitId, p_kind: filter.kind, p_area: filter.area }),
    parsePatterns,
  );
