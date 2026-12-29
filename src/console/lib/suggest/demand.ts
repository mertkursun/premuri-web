import { addDays, localDay } from "../format";
import { localTime, zonedInstant } from "../schedule/zoned";
import { coverOnce, distinctTemplates, rangeKey } from "./templates";
import type { RosterInputs, Shift, Slot, Template } from "./types";

export type Sample = "lastWeek" | "pattern";
export interface Scope { teamId: string | null; area: string | null }
/** `recorded`: the week's shifts that already cover a wanted place. */
/** `covered`: wanted places those shifts already take. */
export interface Demand { slots: Slot[]; recorded: Shift[]; covered: number }

const MINUTE = 60_000;
const PATTERN_WEEKS = 4;
const PATTERN_MIN = 2;

interface Wanted { targetId: string; offset: number; time: string; minutes: number; templateId: string | null }

const dayOf = (inputs: RosterInputs, at: number): string => localDay(new Date(at), inputs.timeZone);
const offsetIn = (inputs: RosterInputs, at: number, monday: string): number => Math.round((Date.parse(dayOf(inputs, at)) - Date.parse(monday)) / 86_400_000);

export const patientsInScope = (inputs: RosterInputs, scope: Scope) =>
  inputs.patients.filter((patient) => (!scope.teamId || patient.teamIds.includes(scope.teamId)) && (!scope.area || patient.areaLabel === scope.area));

function toSlot(inputs: RosterInputs, wanted: Wanted, index: number): Slot {
  const day = addDays(inputs.weekStart, wanted.offset);
  const start = zonedInstant(day, wanted.time, inputs.timeZone).getTime();
  return { id: `${wanted.targetId}|${day}|${wanted.time}|${index}`, targetId: wanted.targetId, day, start, end: start + wanted.minutes * MINUTE, templateId: wanted.templateId };
}

/** The visits of one of the earlier weeks (`back` weeks before the target week). */
function visitsOfWeek(inputs: RosterInputs, ids: ReadonlySet<string>, back: number): Wanted[] {
  const monday = addDays(inputs.weekStart, -7 * back);
  return inputs.shifts.flatMap((shift) => {
    const offset = offsetIn(inputs, shift.start, monday);
    if (!shift.patientId || !ids.has(shift.patientId) || offset < 0 || offset > 6) return [];
    return [{ targetId: shift.patientId, offset, time: localTime(new Date(shift.start), inputs.timeZone), minutes: Math.round((shift.end - shift.start) / MINUTE), templateId: null }];
  });
}

/** A visit seen in at least two of the last four weeks, as often as it usually stands there. */
function patternVisits(inputs: RosterInputs, ids: ReadonlySet<string>): Wanted[] {
  const seen = new Map<string, { wanted: Wanted; counts: number[] }>();
  for (let back = 1; back <= PATTERN_WEEKS; back += 1) {
    visitsOfWeek(inputs, ids, back).forEach((wanted) => {
      const key = `${wanted.targetId}|${wanted.offset}|${wanted.time}|${wanted.minutes}`;
      const entry = seen.get(key) ?? { wanted, counts: Array<number>(PATTERN_WEEKS).fill(0) };
      seen.set(key, { wanted, counts: entry.counts.map((count, index) => (index === back - 1 ? count + 1 : count)) });
    });
  }
  return [...seen.values()].flatMap(({ wanted, counts }) => {
    const often = [...counts].sort((a, b) => b - a)[PATTERN_MIN - 1] ?? 0;
    return Array.from({ length: often }, () => wanted);
  });
}

const HALF = 0.5;

/** A visit is covered by any overlap with the same patient; a unit place by a shift that covers most of it. */
function covers(mode: RosterInputs["mode"], slot: Slot, shift: Shift): boolean {
  if ((mode === "home" ? shift.patientId : shift.unitId) !== slot.targetId) return false;
  const overlap = Math.min(shift.end, slot.end) - Math.max(shift.start, slot.start);
  return mode === "home" ? overlap > 0 : overlap > (slot.end - slot.start) * HALF;
}

/**
 * Ids of the places the given shifts already take. A shift takes one visit; on a unit it takes one place of each
 * template it covers, so a long shift counts for both and nothing is staffed twice.
 */
export function coveredSlots(mode: RosterInputs["mode"], slots: readonly Slot[], shifts: readonly Shift[]): Set<string> {
  const used = new Set<string>();
  const covered = new Set<string>();
  slots.forEach((slot) => {
    const group = mode === "home" ? "" : `${slot.templateId}|${slot.day}`;
    const shift = shifts.find((item) => !used.has(`${item.id}|${group}`) && covers(mode, slot, item));
    if (!shift) return;
    used.add(`${shift.id}|${group}`);
    covered.add(slot.id);
  });
  return covered;
}

/** Takes the covered places off the wanted ones. Places that already began are left out. */
function subtract(inputs: RosterInputs, slots: readonly Slot[], recorded: Shift[], now: number): Demand {
  const covered = coveredSlots(inputs.mode, slots, inputs.shifts);
  const open = slots.filter((slot) => !covered.has(slot.id) && slot.start > now);
  return { slots: [...open].sort((a, b) => a.start - b.start || a.id.localeCompare(b.id)), recorded, covered: covered.size };
}

export const shiftsOfTargets = (inputs: RosterInputs, ids: ReadonlySet<string>): Shift[] =>
  inputs.shifts.filter((shift) => {
    const target = inputs.mode === "home" ? shift.patientId : shift.unitId;
    const offset = offsetIn(inputs, shift.start, inputs.weekStart);
    return target !== null && ids.has(target) && offset >= 0 && offset <= 6;
  });

export function homeDemand(inputs: RosterInputs, sample: Sample, scope: Scope, now: number): Demand {
  const ids = new Set(patientsInScope(inputs, scope).map((patient) => patient.id));
  const wanted = sample === "lastWeek" ? visitsOfWeek(inputs, ids, 1) : patternVisits(inputs, ids);
  const slots = wanted.map((item, index) => toSlot(inputs, item, index));
  return subtract(inputs, slots, shiftsOfTargets(inputs, ids), now);
}

export const ratioNeed = (inputs: RosterInputs, unitId: string): number => {
  const unit = inputs.units.find((item) => item.id === unitId);
  return unit?.ratioLimit && unit.residents > 0 ? Math.ceil(unit.residents / unit.ratioLimit) : 0;
};

/** The unit's shifts of the week before, as the time range each was worked. */
function workedLastWeek(inputs: RosterInputs, unitId: string) {
  const monday = addDays(inputs.weekStart, -7);
  return inputs.shifts.flatMap((shift) => {
    const offset = offsetIn(inputs, shift.start, monday);
    if (shift.unitId !== unitId || offset < 0 || offset > 6) return [];
    const startTime = localTime(new Date(shift.start), inputs.timeZone);
    return [{ offset, startTime, key: rangeKey({ id: "", name: "", startTime, durationMin: Math.round((shift.end - shift.start) / MINUTE) }) }];
  });
}

/**
 * People per shift to start from: last week's fullest day, never below the unit's own ratio. Hours are staffed once:
 * a time range is counted on one template only, and templates overlapping a counted one start at 0.
 */
export function defaultCounts(inputs: RosterInputs, unitId: string): Record<string, number> {
  const need = ratioNeed(inputs, unitId);
  const templates = distinctTemplates(inputs.templates);
  const worked = workedLastWeek(inputs, unitId);
  const ranges = new Set(templates.map(rangeKey));
  // A shift belongs to the template of exactly its hours; one that matches none counts by its start time.
  const peak = (template: Template): number => {
    const perDay = Array<number>(7).fill(0);
    worked.forEach((shift) => {
      const isThis = ranges.has(shift.key) ? shift.key === rangeKey(template) : shift.startTime === template.startTime;
      if (isThis) perDay[shift.offset] = (perDay[shift.offset] ?? 0) + 1;
    });
    return Math.max(need, ...perDay);
  };
  const used = (template: Template): number => worked.filter((shift) => shift.key === rangeKey(template)).length;
  const counted = new Set(coverOnce(templates.filter((template) => peak(template) > 0), used).map((template) => template.id));
  return Object.fromEntries(inputs.templates.map((template) => [template.id, counted.has(template.id) ? peak(template) : 0]));
}

export function facilityDemand(inputs: RosterInputs, unitId: string, counts: Readonly<Record<string, number>>, now: number): Demand {
  const slots = inputs.templates.flatMap((template) =>
    Array.from({ length: 7 }, (_, offset) => offset).flatMap((offset) =>
      Array.from({ length: counts[template.id] ?? 0 }, (_, index) => toSlot(inputs, { targetId: unitId, offset, time: template.startTime, minutes: template.durationMin, templateId: template.id }, index)),
    ),
  );
  return subtract(inputs, slots, shiftsOfTargets(inputs, new Set([unitId])), now);
}
