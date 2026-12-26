import type { Bed, Resident, Room, Structure, Unit, UnitOverview } from "../../types/facility";

/** The bed map: what lies in which bed, built from the structure tables and the residents list. */
export type BedState = "occupied" | "reserved" | "free" | "out";
export interface BedView { bed: Bed; state: BedState; resident: Resident | null }
export interface RoomView { room: Room; beds: BedView[] }
export interface UnitView { unit: Unit; rooms: RoomView[] }

const byText = (a: string, b: string): number => a.localeCompare(b, "tr", { numeric: true });
export const bySortThenName = <T extends { sortOrder: number; name: string }>(a: T, b: T): number => a.sortOrder - b.sortOrder || byText(a.name, b.name);

/** A resident who lives here but is not in the bed right now, or whose consent is awaited, holds the bed. */
function stateOf(bed: Bed, resident: Resident | null): BedState {
  if (resident) return resident.status === "admitted" ? "occupied" : "reserved";
  return bed.status === "out_of_service" ? "out" : "free";
}

export function buildBedMap(structure: Structure, residents: readonly Resident[], includeArchived = false): UnitView[] {
  const occupant = new Map(residents.flatMap((resident) => (resident.bedId ? [[resident.bedId, resident] as const] : [])));
  return structure.units
    .filter((unit) => includeArchived || !unit.isArchived)
    .sort(bySortThenName)
    .map((unit) => ({
      unit,
      rooms: structure.rooms
        .filter((room) => room.unitId === unit.id)
        .sort(bySortThenName)
        .map((room) => ({
          room,
          beds: structure.beds
            .filter((bed) => bed.roomId === room.id)
            .sort((a, b) => byText(a.label, b.label))
            .map((bed) => ({ bed, state: stateOf(bed, occupant.get(bed.id) ?? null), resident: occupant.get(bed.id) ?? null })),
        })),
    }));
}

/** "201 · A": the door plate of a bed. */
export const doorPlate = (roomName: string | null, bedLabel: string | null): string | null => (roomName && bedLabel ? `${roomName} · ${bedLabel}` : null);

export interface BedChoice { bedId: string; unitId: string; unitName: string; plate: string }
/** Beds a resident can be put in: usable and empty. */
export const freeBeds = (map: readonly UnitView[]): BedChoice[] =>
  map.flatMap(({ unit, rooms }) => rooms.flatMap(({ room, beds }) => beds.filter((view) => view.state === "free").map((view) => ({ bedId: view.bed.id, unitId: unit.id, unitName: unit.name, plate: `${room.name} · ${view.bed.label}` }))));

export const totalOf = (overview: readonly UnitOverview[]): UnitOverview | null => overview.find((row) => row.unitId === null) ?? null;
export const unitRows = (overview: readonly UnitOverview[]): UnitOverview[] => overview.filter((row) => row.unitId !== null);
/** Share of usable beds that are taken, 0–1. A unit without usable beds is empty, not full. */
export const occupancyShare = (row: Pick<UnitOverview, "bedsUsable" | "bedsOccupied">): number => (row.bedsUsable > 0 ? Math.min(1, row.bedsOccupied / row.bedsUsable) : 0);
export const freeCount = (row: Pick<UnitOverview, "bedsUsable" | "bedsOccupied">): number => Math.max(0, row.bedsUsable - row.bedsOccupied);

/** Moves a position in a grid of `columns`; stays inside `[0, count)`. Keyboard path of the bed map. */
export function stepInGrid(index: number, key: string, count: number, columns: number): number {
  const delta = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : key === "ArrowDown" ? columns : key === "ArrowUp" ? -columns : 0;
  if (key === "Home") return 0;
  if (key === "End") return Math.max(0, count - 1);
  const next = index + delta;
  return next >= 0 && next < count ? next : index;
}
