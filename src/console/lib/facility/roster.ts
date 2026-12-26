import { addDays, localDay, startOfDay, weekRange } from "../format";
import type { ClinicalTitle, ShiftTemplate, UnitShift } from "../../types/facility";

/** The week grid of a unit: days, cells, and the two summary rows (ratio, health staff). */
const MINUTE = 60_000;
export const HEALTH_TITLES: readonly ClinicalTitle[] = ["nurse", "health_officer", "physician"];

/** Monday of the week around `now`, as a local day. */
export const mondayOf = (now: Date, timeZone: string): string => localDay(weekRange(now, timeZone).from, timeZone);
export const weekDays = (monday: string): string[] => Array.from({ length: 7 }, (_, index) => addDays(monday, index));
/** A `yyyy-mm-dd` Monday from the address, or null when it is not a Monday. */
export const readMonday = (value: string | null): string | null => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).getUTCDay() === 1 ? value : null);

/** The instants of a template placed on a local day (the template's start is a wall-clock time of the facility). */
export function templateRange(day: string, template: Pick<ShiftTemplate, "startTime" | "durationMin">, timeZone: string): { startsAt: string; endsAt: string } {
  const [hours, minutes] = template.startTime.split(":").map(Number);
  const start = startOfDay(day, timeZone).getTime() + ((hours ?? 0) * 60 + (minutes ?? 0)) * MINUTE;
  return { startsAt: new Date(start).toISOString(), endsAt: new Date(start + template.durationMin * MINUTE).toISOString() };
}

/** "08:00–16:00" of a template, without a date. */
export function templateHours(template: Pick<ShiftTemplate, "startTime" | "durationMin">): string {
  const [hours, minutes] = template.startTime.split(":").map(Number);
  const end = ((hours ?? 0) * 60 + (minutes ?? 0) + template.durationMin) % (24 * 60);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${template.startTime}–${two(Math.floor(end / 60))}:${two(end % 60)}`;
}

/** A shift belongs to the local day it starts on. */
export const shiftDay = (shift: Pick<UnitShift, "startsAt">, timeZone: string): string => localDay(new Date(shift.startsAt), timeZone);
export const cellShifts = (shifts: readonly UnitShift[], userId: string, day: string, timeZone: string): UnitShift[] =>
  shifts.filter((shift) => shift.userId === userId && shiftDay(shift, timeZone) === day);

export interface DaySummary { day: string; staff: number; ratio: number | null; hasHealthStaff: boolean; hasLead: boolean }
/**
 * Per day: how many people are planned, residents per planned person (null without staff) and whether somebody with
 * a health title is among them. `titleOf` answers for a user id.
 */
export function summarizeDays(days: readonly string[], shifts: readonly UnitShift[], residentsPresent: number, titleOf: (userId: string) => ClinicalTitle | null, timeZone: string): DaySummary[] {
  return days.map((day) => {
    const ofDay = shifts.filter((shift) => shiftDay(shift, timeZone) === day);
    const people = [...new Set(ofDay.flatMap((shift) => shift.userId ?? []))];
    return {
      day,
      staff: people.length,
      ratio: people.length > 0 ? Math.round((residentsPresent / people.length) * 10) / 10 : null,
      hasHealthStaff: people.some((userId) => HEALTH_TITLES.includes(titleOf(userId) ?? "other")),
      hasLead: ofDay.some((shift) => shift.isLead),
    };
  });
}

export const TEMPLATE_DURATION = { min: 60, max: 960 } as const;
