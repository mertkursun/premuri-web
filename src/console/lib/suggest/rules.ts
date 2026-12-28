import { addDays, localDay, startOfDay } from "../format";
import { zonedInstant } from "../schedule/zoned";
import type { Block, Member, RosterInputs, Shift, Slot } from "./types";

export const HOUR = 3_600_000;
/** The owner's hard limit; an organisation with a lower "high" threshold keeps its own. */
export const WEEKLY_HARD_HOURS = 45;
export const MAX_SHIFT_HOURS = 16;

/* Time-zone formatting is slow, and the solver asks about the same instants thousands of times. */
function memo<T>(read: (at: number, timeZone: string) => T): (at: number, timeZone: string) => T {
  const seen = new Map<string, T>();
  return (at, timeZone) => {
    const key = `${timeZone}|${at}`;
    const known = seen.get(key);
    if (known !== undefined) return known;
    if (seen.size > 20_000) seen.clear();
    const value = read(at, timeZone);
    seen.set(key, value);
    return value;
  };
}

export const dayAt = memo((at, timeZone) => localDay(new Date(at), timeZone));

/** The two night windows a shift that starts on this day can touch. */
const nightsFrom = memo((at, timeZone) => {
  const day = dayAt(at, timeZone);
  return [addDays(day, -1), day, addDays(day, 1)].map((item) => ({ from: zonedInstant(item, "22:00", timeZone).getTime(), to: zonedInstant(addDays(item, 1), "06:00", timeZone).getTime() }));
});

export const weeklyLimit = (inputs: RosterInputs): number => Math.min(inputs.settings.weeklyHoursHigh, WEEKLY_HARD_HOURS);

export interface Span { start: number; end: number; patientId: string | null; unitId: string | null }

const weeks = new Map<string, { from: number; to: number }>();

export function weekBounds(inputs: RosterInputs): { from: number; to: number } {
  const key = `${inputs.timeZone}|${inputs.weekStart}`;
  const known = weeks.get(key) ?? { from: startOfDay(inputs.weekStart, inputs.timeZone).getTime(), to: startOfDay(addDays(inputs.weekStart, 7), inputs.timeZone).getTime() };
  weeks.set(key, known);
  return known;
}

export const weekMs = (spans: readonly Span[], week: { from: number; to: number }): number =>
  spans.reduce((sum, span) => sum + Math.max(0, Math.min(span.end, week.to) - Math.max(span.start, week.from)), 0);

/** Milliseconds of a span between 22:00 and 06:00 local, the definition of `console_staff_load`. */
export const nightMs = (span: Pick<Span, "start" | "end">, timeZone: string): number =>
  nightsFrom(span.start, timeZone).reduce((total, night) => total + Math.max(0, Math.min(span.end, night.to) - Math.max(span.start, night.from)), 0);

export const isAssigned = (member: Member, slot: Slot, mode: RosterInputs["mode"]): boolean =>
  (mode === "home" ? member.patientIds : member.unitIds).includes(slot.targetId);

export function isAbsent(member: Member, span: Pick<Span, "start" | "end">, timeZone: string): boolean {
  if (member.absences.length === 0) return false;
  const first = dayAt(span.start, timeZone);
  const last = dayAt(span.end - 1, timeZone);
  return member.absences.some((absence) => absence.from <= last && absence.to >= first);
}

/**
 * The shortest rest this slot would leave, or null when nothing is too close. Home visits of one day follow each other
 * by design, so at home only shifts of different days count; a unit shift needs the rest before any other shift.
 */
function shortRest(inputs: RosterInputs, busy: readonly Span[], slot: Slot): number | null {
  const min = inputs.settings.minRestHours * HOUR;
  let shortest: number | null = null;
  for (const other of busy) {
    const gap = other.start < slot.start ? slot.start - other.end : other.start - slot.end;
    if (gap < 0 || gap >= min || (shortest !== null && gap >= shortest)) continue;
    if (inputs.mode === "home" && dayAt(other.start, inputs.timeZone) === dayAt(slot.start, inputs.timeZone)) continue;
    shortest = gap;
  }
  return shortest === null ? null : shortest / HOUR;
}

/** The first hard rule this member would break with this slot, or null. No preference ever overrides one. */
export function blockOf(inputs: RosterInputs, member: Member, busy: readonly Span[], slot: Slot): Block | null {
  if (!isAssigned(member, slot, inputs.mode)) return { code: "notAssigned" };
  if (isAbsent(member, slot, inputs.timeZone)) return { code: "absent" };
  if (busy.some((other) => other.start < slot.end && slot.start < other.end)) return { code: "overlap" };
  if (slot.end - slot.start > MAX_SHIFT_HOURS * HOUR) return { code: "tooLong" };
  const rest = shortRest(inputs, busy, slot);
  if (rest !== null) return { code: "rest", hours: rest };
  const hours = weekMs([...busy, { ...slot, patientId: null, unitId: null }], weekBounds(inputs)) / HOUR;
  return hours > weeklyLimit(inputs) ? { code: "weekly", hours } : null;
}

/**
 * The rest the staff load page would call short: the smallest gap under the minimum between this span and the member's
 * shift before or after it, same day included. The proposal allows it between home visits, so the draft says so.
 */
export function flaggedRest(inputs: RosterInputs, busy: readonly Span[], span: Pick<Span, "start" | "end">): number | null {
  const before = busy.filter((other) => other.start <= span.start).reduce<Span | null>((last, other) => (!last || other.start > last.start ? other : last), null);
  const after = busy.filter((other) => other.start > span.start).reduce<Span | null>((first, other) => (!first || other.start < first.start ? other : first), null);
  const gaps = [before ? span.start - before.end : null, after ? after.start - span.end : null]
    .filter((gap): gap is number => gap !== null && gap < inputs.settings.minRestHours * HOUR);
  return gaps.length > 0 ? Math.max(0, Math.min(...gaps)) / HOUR : null;
}

export const spanOfShift = (shift: Shift): Span => ({ start: shift.start, end: shift.end, patientId: shift.patientId, unitId: shift.unitId });
