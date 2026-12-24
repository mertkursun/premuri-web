import { addDays, startOfDay } from "./format";
import { isDay, mondayOf } from "./schedule/week";

/** Date filters shared by visits and the audit log. Both days are inclusive calendar days of the organization. */
export const RANGE_PRESETS = ["thisWeek", "lastWeek", "thisMonth", "lastMonth", "custom"] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];
export interface DayRange { from: string; to: string }

export const firstOfMonth = (day: string): string => `${day.slice(0, 7)}-01`;
/** First day of the month `amount` months away. */
export function addMonths(day: string, amount: number): string {
  const date = new Date(`${firstOfMonth(day)}T00:00:00Z`);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + amount, 1)).toISOString().slice(0, 10);
}

export function presetRange(preset: Exclude<RangePreset, "custom">, today: string): DayRange {
  if (preset === "thisWeek") return { from: mondayOf(today), to: addDays(mondayOf(today), 6) };
  if (preset === "lastWeek") return { from: addDays(mondayOf(today), -7), to: addDays(mondayOf(today), -1) };
  if (preset === "thisMonth") return { from: firstOfMonth(today), to: addDays(addMonths(today, 1), -1) };
  return { from: addMonths(today, -1), to: addDays(firstOfMonth(today), -1) };
}

export const isRange = (range: DayRange): boolean => isDay(range.from) && isDay(range.to) && range.from <= range.to;
export const rangeSpan = (range: DayRange, timeZone: string): { fromIso: string; toIso: string } => ({ fromIso: startOfDay(range.from, timeZone).toISOString(), toIso: startOfDay(addDays(range.to, 1), timeZone).toISOString() });
