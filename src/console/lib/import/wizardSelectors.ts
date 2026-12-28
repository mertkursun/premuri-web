import { facilityNeed, type ImportKind, type ImportRecord, type Place, type RowStatus, type WireRow } from "../../services/importContract";
import type { OrgMix } from "../../hooks/facility/useOrgMix";
import type { Facility, Structure } from "../../types/facility";
import { missingPlaces, type MissingPlaces } from "./missingPlaces";
import type { ImportContext } from "./rowRules";
import { toApply, toCheck, withServerCheck } from "./serverCheck";
import type { PreparedRow } from "./types";
import { prepareRaw, prepareRows } from "./validateRow";
import type { Audience, WizardState } from "./wizard";

/** What the screens read from the state. Pure, so a component may wrap them in `useMemo`. */
const HOME: readonly ImportKind[] = ["patients", "contacts", "staff"];
const FACILITY: readonly ImportKind[] = ["structure", "residents", "contacts", "staff"];

/** `null` = a mixed organisation has to say first whom the list is about (§3). */
export const audienceOf = (mix: OrgMix, chosen: Audience | null): Audience | null => (mix === "homeCare" ? "home" : mix === "facilityOnly" ? "facility" : chosen);
/** The cards in the suggested order, only those the server allows. */
export const kindsFor = (audience: Audience, allowed: readonly ImportKind[]): ImportKind[] => (audience === "home" ? HOME : FACILITY).filter((kind) => allowed.includes(kind));

/** A list of residents or a structure needs a facility; the only open one is taken without asking. */
export function facilityFor(kind: ImportKind, audience: Audience, facilities: readonly Facility[], chosen: string | null): { id: string | null; isMissing: boolean } {
  const isNeeded = facilityNeed[kind] === "required" || (facilityNeed[kind] === "optional" && audience === "facility");
  if (!isNeeded) return { id: null, isMissing: false };
  const open = facilities.filter((facility) => !facility.isClosed);
  const id = open.find((facility) => facility.id === chosen)?.id ?? (open.length === 1 ? (open[0]?.id ?? null) : null);
  return { id, isMissing: id === null };
}

/** `knownServices`: units the facility already has, by `placeKey`; nobody is asked about them again. */
export type RowContext = Omit<ImportContext, "unitServices" | "defaultRole"> & { knownServices?: ImportContext["unitServices"] };
const contextOf = (state: WizardState, context: RowContext): ImportContext => ({ ...context, unitServices: { ...context.knownServices, ...state.unitServices }, defaultRole: state.defaultRole });

/** The browser's own verdict on every row. Slow part: depends on rows, columns, edits, services and role only. */
export function localRows(state: WizardState, context: RowContext): PreparedRow[] {
  const { kind, headerRow, columns, edits } = state;
  return kind === null || headerRow === null ? [] : prepareRows({ kind, rows: state.rows, headerRow, columns, edits, context: contextOf(state, context) });
}
export const reviewedRows = (state: WizardState, local: readonly PreparedRow[]): PreparedRow[] => withServerCheck(local, state.checked);
/** What `checkAll` still has to ask about. */
export const rowsToCheck = (state: WizardState, local: readonly PreparedRow[]): WireRow[] => toCheck(local).filter((row) => !state.checked.has(row.row));

/** Counts of the tabs. A row taken out is counted nowhere. */
export function tabCounts(rows: readonly PreparedRow[], excluded: ReadonlySet<number>): Record<RowStatus, number> {
  return rows.filter((row) => !excluded.has(row.row)).reduce((counts, row) => ({ ...counts, [row.status]: counts[row.status] + 1 }), { ready: 0, similar: 0, exists: 0, error: 0 });
}

/** The structure a resident list needs and the facility does not have. */
export const missingOf = (state: WizardState, rows: readonly PreparedRow[], structure: Structure): MissingPlaces | null => (state.kind === "residents" ? missingPlaces(rows, structure, state.choices.excluded) : null);
/** The same as rows of the `structure` import. One with an error (a mixed facility without a service type) must be solved first. */
export const structureRows = (state: WizardState, missing: MissingPlaces, context: RowContext): PreparedRow[] => prepareRaw("structure", missing.rows, contextOf(state, context));

/** What the approval covers, in the order it is sent. Without the structure, a resident whose bed is missing gets no bed. */
export function partsToSend(state: WizardState, rows: readonly PreparedRow[], structure: readonly PreparedRow[]): { kind: ImportKind; rows: WireRow[] }[] {
  if (state.kind === null) return [];
  const own = toApply(rows, state.choices);
  if (state.isWithStructure) return [{ kind: "structure" as const, rows: toApply(structure, { decisions: {}, approved: new Set(), excluded: new Set() }) }, { kind: state.kind, rows: own }].filter((part) => part.rows.length > 0);
  const bedless = new Set(rows.filter((row) => row.needsStructure).map((row) => row.row));
  const placed = own.map((row) => (bedless.has(row.row) ? { ...row, values: Object.fromEntries(Object.entries(row.values).filter(([key]) => key !== "unit" && key !== "room" && key !== "bed")) } : row));
  return placed.length > 0 ? [{ kind: state.kind, rows: placed }] : [];
}

/** People who would lie in a bed against the places of the licence. A row the server refused for that very reason counts too. */
export function overCapacity(state: WizardState, rows: readonly PreparedRow[]): { licensed: number; people: number } | null {
  if (!state.capacity || state.kind !== "residents") return null;
  const isIn = (row: PreparedRow) => row.status === "ready" || (row.status === "similar" && state.choices.decisions[row.row] === "create") || row.issues.some((issue) => issue.code === "FACILITY_NO_CAPACITY");
  const people = state.capacity.inUse + rows.filter((row) => row.values.bed !== undefined && !state.choices.excluded.has(row.row) && isIn(row)).length;
  return people > state.capacity.licensed ? { licensed: state.capacity.licensed, people } : null;
}

/** Every bed the file names. The server calls the ones it does not have "ready after the structure" instead of an error. */
export function plannedPlaces(rows: readonly PreparedRow[]): Place[] {
  const places = rows.flatMap(({ values: { unit, room, bed } }) => (unit === undefined || room === undefined || bed === undefined ? [] : [{ unit: String(unit), room: String(room), bed: String(bed) }]));
  return [...new Map(places.map((place) => [JSON.stringify(place), place])).values()];
}

/** The same file, sheet, kind and facility as an earlier import: `open` is continued, `finished` is only mentioned. */
export function seenBefore(fingerprint: string, kind: ImportKind, facilityId: string | null, records: readonly ImportRecord[]): { open: ImportRecord | null; finished: ImportRecord | null } {
  const same = records.filter((record) => record.fingerprint === fingerprint && record.kind === kind && record.facilityId === facilityId);
  return { open: same.find((record) => record.status === "open") ?? null, finished: same.find((record) => record.status === "finished") ?? null };
}
