import type { ImportKind, RowCode, WireValues } from "../../services/importContract";
import { importFold, placeKey } from "./normalize";
import { ROOM_BEDS_MAX } from "./rowRules";
import type { PreparedRow } from "./types";

/** Rules between the rows of one file (CONSOLE-IMPORT-PLAN §5). The first of two rows stands, the later one is marked. */
const SEP = "\u0001";
const keyOf = (...parts: readonly unknown[]): string => parts.map((part) => placeKey(String(part ?? ""))).join(SEP);

function fail(row: PreparedRow, code: RowCode, field: string, otherRow?: number): PreparedRow {
  return { ...row, status: "error", issues: [...row.issues, { code, field, ...(otherRow === undefined ? {} : { otherRow }) }] };
}

/** Walks the rows in file order; `visit` keeps what it saw in its own maps, so 2,000 rows take one pass. */
const walk = (rows: readonly PreparedRow[], visit: (row: PreparedRow) => PreparedRow): PreparedRow[] => rows.map((row) => (row.status === "error" ? row : visit(row)));

function people(rows: readonly PreparedRow[]): PreparedRow[] {
  const refs = new Map<string, number>();
  const beds = new Map<string, number>();
  const names = new Map<string, { row: number; hasAllRefs: boolean }>();
  return walk(rows, (row) => {
    const { external_ref: ref, full_name: name, unit, room, bed } = row.values;
    const refKey = ref === undefined ? null : keyOf(ref);
    const bedKey = bed === undefined ? null : keyOf(unit, room, bed);
    const sameRef = refKey === null ? undefined : refs.get(refKey);
    if (sameRef !== undefined) return fail(row, "DUPLICATE_IN_FILE", "external_ref", sameRef);
    const sameBed = bedKey === null ? undefined : beds.get(bedKey);
    if (sameBed !== undefined) return fail(row, "FACILITY_BED_OCCUPIED", "bed", sameBed);
    if (refKey !== null) refs.set(refKey, row.row);
    if (bedKey !== null) beds.set(bedKey, row.row);
    const nameKey = importFold(String(name));
    const seen = names.get(nameKey);
    names.set(nameKey, { row: seen?.row ?? row.row, hasAllRefs: (seen?.hasAllRefs ?? true) && refKey !== null });
    /* Two people of one name with two file numbers are two people; without a number nobody can tell. */
    if (!seen || (seen.hasAllRefs && refKey !== null)) return row;
    return { ...row, status: "similar", issues: [...row.issues, { code: "NAME_MATCH", field: "full_name", otherRow: seen.row }] };
  });
}

function contacts(rows: readonly PreparedRow[]): PreparedRow[] {
  const seen = new Map<string, readonly { row: number; phone: unknown }[]>();
  const primaries = new Set<string>();
  return walk(rows, (row) => {
    const { person_ref: ref, person_name: person, contact_name: name, phone } = row.values;
    const owner = ref === undefined ? `n${SEP}${importFold(String(person))}` : `r${SEP}${keyOf(ref)}`;
    const contact = `${owner}${SEP}${importFold(String(name))}`;
    const earlier = seen.get(contact) ?? [];
    const same = earlier.find((other) => phone === undefined || other.phone === undefined || other.phone === phone);
    if (same) return fail(row, "DUPLICATE_IN_FILE", "contact_name", same.row);
    seen.set(contact, [...earlier, { row: row.row, phone }]);
    if (row.values.is_primary !== true) return row;
    const isSecond = primaries.has(owner);
    primaries.add(owner);
    /* One primary relative per person: the first one named keeps it. */
    return isSecond ? { ...row, values: { ...row.values, is_primary: false } } : row;
  });
}

function staff(rows: readonly PreparedRow[]): PreparedRow[] {
  const seen = new Map<string, number>();
  return walk(rows, (row) => {
    const email = String(row.values.email);
    const same = seen.get(email);
    if (same !== undefined) return fail(row, "DUPLICATE_IN_FILE", "email", same);
    seen.set(email, row.row);
    return row;
  });
}

interface RoomSeen { name: WireValues["room"]; stated: number | null; beds: number }

/** One unit, one spelling, one service type; a room holds no more beds than it says (at most eight). */
function structure(rows: readonly PreparedRow[]): PreparedRow[] {
  const units = new Map<string, WireValues>();
  const rooms = new Map<string, RoomSeen>();
  const lines = new Map<string, number>();
  const checked = walk(rows, (row) => {
    const { unit, room, bed, service_type: service, unit_kind: kind, bed_count: bedCount, room_capacity: capacity } = row.values;
    const line = keyOf(unit, room, bed);
    const same = lines.get(line);
    if (same !== undefined) return fail(row, "DUPLICATE_IN_FILE", bed !== undefined ? "bed" : room !== undefined ? "room" : "unit", same);
    const knownUnit = units.get(keyOf(unit));
    if (knownUnit && knownUnit.service_type !== service) return fail(row, "STRUCTURE_INVALID", "service_type");
    const roomKey = keyOf(unit, room);
    const knownRoom = room === undefined ? undefined : rooms.get(roomKey);
    const stated = capacity === undefined ? (knownRoom?.stated ?? null) : Number(capacity);
    if (knownRoom && knownRoom.stated !== null && knownRoom.stated !== stated) return fail(row, "STRUCTURE_INVALID", "room_capacity");
    const beds = (knownRoom?.beds ?? 0) + (bed === undefined ? Number(bedCount ?? 0) : 1);
    if (beds > (stated ?? ROOM_BEDS_MAX)) return fail(row, "STRUCTURE_INVALID", bed === undefined ? "bed_count" : "bed");
    lines.set(line, row.row);
    const own = knownUnit ?? { unit, unit_kind: kind, service_type: service };
    units.set(keyOf(unit), own);
    if (room === undefined) return { ...row, values: { ...row.values, ...own } };
    rooms.set(roomKey, { name: knownRoom?.name ?? room, stated, beds });
    return { ...row, values: { ...row.values, ...own, room: knownRoom?.name ?? room } };
  });
  /* The capacity of a room is known only after its last bed: the stated one, otherwise the beds counted in the file. */
  return checked.map((row) => {
    const seen = row.status === "error" || row.values.room === undefined ? undefined : rooms.get(keyOf(row.values.unit, row.values.room));
    const capacity = seen ? (seen.stated ?? seen.beds) : 0;
    return capacity > 0 ? { ...row, values: { ...row.values, room_capacity: capacity } } : row;
  });
}

export function crossCheck(kind: ImportKind, rows: readonly PreparedRow[]): PreparedRow[] {
  switch (kind) {
    case "structure": return structure(rows);
    case "contacts": return contacts(rows);
    case "staff": return staff(rows);
    case "residents":
    case "patients": return people(rows);
  }
}
