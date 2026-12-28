import type { Structure } from "../../types/facility";
import { placeKey } from "./normalize";
import type { PreparedRow, RawValues } from "./types";

/** One list, two imports (CONSOLE-IMPORT-PLAN §3): the units, rooms and beds a resident file speaks of. */
const SEP = "\u0001";
const pathOf = (...parts: readonly unknown[]): string => parts.map((part) => placeKey(String(part ?? ""))).join(SEP);

export interface PlaceCounts { units: number; rooms: number; beds: number }
export interface MissingPlaces { rows: { row: number; raw: RawValues }[]; counts: PlaceCounts }

/** Every path that exists, archived units included: their names are taken, so nothing new is made under them. */
function existing(structure: Structure): ReadonlySet<string> {
  const units = new Map(structure.units.map((unit) => [unit.id, pathOf(unit.name)]));
  const rooms = new Map(structure.rooms.map((room) => [room.id, `${units.get(room.unitId) ?? ""}${SEP}${placeKey(room.name)}`]));
  return new Set([...units.values(), ...rooms.values(), ...structure.beds.map((bed) => `${rooms.get(bed.roomId) ?? ""}${SEP}${placeKey(bed.label)}`)]);
}

/** The same rows when the user does not want the structure: who has no bed here yet comes in without one. */
export function withoutMissingBeds(residents: readonly PreparedRow[], structure: Structure): PreparedRow[] {
  const known = existing(structure);
  return residents.map((item) => {
    const { unit, room, bed, ...values } = item.values;
    const isThere = known.has(bed === undefined ? (room === undefined ? pathOf(unit) : pathOf(unit, room)) : pathOf(unit, room, bed));
    return unit === undefined || isThere ? item : { ...item, values, warnings: [...new Set([...item.warnings, "NO_BED" as const])] };
  });
}

/**
 * What is not there yet: one raw row per missing line, ready for a `structure` import (`prepareRaw`), and exact numbers
 * for "3 units, 24 rooms, 48 beds". The register is read here because a check in parts would count a unit twice.
 */
export function missingPlaces(residents: readonly PreparedRow[], structure: Structure, excluded: ReadonlySet<number>): MissingPlaces {
  const known = existing(structure);
  const found = { units: new Set<string>(), rooms: new Set<string>(), beds: new Set<string>() };
  const rows = residents.flatMap(({ row, status, values: { unit, room, bed } }) => {
    if (status === "error" || excluded.has(row) || unit === undefined) return [];
    const levels = [["units", pathOf(unit)], ...(room === undefined ? [] : [["rooms", pathOf(unit, room)]]), ...(bed === undefined ? [] : [["beds", pathOf(unit, room, bed)]])] as [keyof PlaceCounts, string][];
    const fresh = levels.filter(([level, path]) => !known.has(path) && !found[level].has(path));
    fresh.forEach(([level, path]) => found[level].add(path));
    return fresh.length === 0 ? [] : [{ row, raw: { unit: String(unit), ...(room === undefined ? {} : { room: String(room) }), ...(bed === undefined ? {} : { bed: String(bed) }) } }];
  });
  return { rows, counts: { units: found.units.size, rooms: found.rooms.size, beds: found.beds.size } };
}
