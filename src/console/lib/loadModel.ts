import type { LoadLevel, LoadReason, LoadRow, LoadThresholds } from "../types/load";
import { addDays } from "./format";
import { isDay } from "./schedule/week";
import type { SortState } from "./overviewModel";

/** Pure rules of the staff load screen (DESIGN-CONSOLE §14.3). The level and its reasons always come from the server. */
export const LOAD_RANGES = ["week", "month"] as const;
export type LoadRange = (typeof LOAD_RANGES)[number];
/** Days of each range, today included; the server takes at most 31. */
export const RANGE_DAYS: Record<LoadRange, number> = { week: 7, month: 30 };
export const loadRange = (range: LoadRange, today: string): { from: string; to: string } => ({ from: addDays(today, 1 - RANGE_DAYS[range]), to: today });

export const isAboveThreshold = (row: LoadRow): boolean => row.level === "high" || row.level === "over";
export interface LoadFilter { teamId: string | null; isAboveOnly: boolean }
/** The order of the server (by name) is kept. */
export const filterLoad = (rows: readonly LoadRow[], filter: LoadFilter): LoadRow[] =>
  rows.filter((row) => (!filter.teamId || row.teamIds.includes(filter.teamId)) && (!filter.isAboveOnly || isAboveThreshold(row)));
export const loadSummary = (rows: readonly LoadRow[]): { above: number; low: number } => ({ above: rows.filter(isAboveThreshold).length, low: rows.filter((row) => row.level === "low").length });

const MINUTES_PER_TENTH = 6;
/** Minutes as hours with one decimal at most. */
export const hoursOf = (minutes: number): number => Math.round(minutes / MINUTES_PER_TENTH) / 10;
export const percentOf = (ratio: number): number => Math.round(ratio * 100);

/** The cell a reason is written in bold in. */
export type LoadCell = "patients" | "shift" | "night" | "rest";
const REASON_CELL: Record<LoadReason, LoadCell> = { weekly_hours: "shift", patients: "patients", night_ratio: "night", rest: "rest" };
export const isMarked = (row: LoadRow, cell: LoadCell): boolean => row.levelReasons.some((reason) => REASON_CELL[reason] === cell);

/** Sorting is the user's own choice; without one the rows stay as the server sent them (by name). */
export type LoadSort = "level" | "patients" | "shift";
const LEVEL_ORDER: Record<LoadLevel, number> = { low: 0, normal: 1, high: 2, over: 3 };
const SORT_VALUE: Record<LoadSort, (row: LoadRow) => number> = { level: (row) => LEVEL_ORDER[row.level], patients: (row) => row.assignedGroups, shift: (row) => row.shiftMinutes ?? -1 };
export function sortLoad(rows: readonly LoadRow[], sort: SortState<LoadSort> | null): LoadRow[] {
  if (!sort) return [...rows];
  const sign = sort.direction === "ascending" ? 1 : -1;
  return [...rows].sort((a, b) => sign * (SORT_VALUE[sort.id](a) - SORT_VALUE[sort.id](b)));
}

/** The defaults of `org_load_settings`. */
export const DEFAULT_THRESHOLDS: LoadThresholds = { weeklyHoursHigh: 45, weeklyHoursOver: 60, patientsHigh: 8, patientsOver: 12, nightRatioHigh: 0.4, minRestHours: 11 };
export const THRESHOLD_FIELDS = ["weeklyHoursHigh", "weeklyHoursOver", "patientsHigh", "patientsOver", "nightPercent", "minRestHours"] as const;
export type ThresholdField = (typeof THRESHOLD_FIELDS)[number];
export type ThresholdDraft = Record<ThresholdField, string>;
/** The ranges `org_save_load_settings` accepts; the night share is typed as a percentage. */
export const THRESHOLD_LIMITS: Record<ThresholdField, { min: number; max: number }> = {
  weeklyHoursHigh: { min: 1, max: 167 },
  weeklyHoursOver: { min: 2, max: 168 },
  patientsHigh: { min: 1, max: 499 },
  patientsOver: { min: 2, max: 500 },
  nightPercent: { min: 5, max: 100 },
  minRestHours: { min: 0, max: 24 },
};
export const toDraft = (value: LoadThresholds): ThresholdDraft => ({
  weeklyHoursHigh: String(value.weeklyHoursHigh),
  weeklyHoursOver: String(value.weeklyHoursOver),
  patientsHigh: String(value.patientsHigh),
  patientsOver: String(value.patientsOver),
  nightPercent: String(percentOf(value.nightRatioHigh)),
  minRestHours: String(value.minRestHours),
});

export type ThresholdProblem = "range" | "order";
export type ThresholdRead = { ok: true; value: LoadThresholds } | { ok: false; problems: Partial<Record<ThresholdField, ThresholdProblem>> };
const WHOLE = /^\d{1,3}$/;
/** Whole numbers inside the server's ranges, and each "over" above its "high". */
export function readThresholds(draft: ThresholdDraft): ThresholdRead {
  const read = (field: ThresholdField): number | null => {
    const text = draft[field].trim();
    const value = WHOLE.test(text) ? Number(text) : null;
    return value !== null && value >= THRESHOLD_LIMITS[field].min && value <= THRESHOLD_LIMITS[field].max ? value : null;
  };
  const [weeklyHoursHigh, weeklyHoursOver, patientsHigh, patientsOver, nightPercent, minRestHours] = [read("weeklyHoursHigh"), read("weeklyHoursOver"), read("patientsHigh"), read("patientsOver"), read("nightPercent"), read("minRestHours")];
  const problems: Partial<Record<ThresholdField, ThresholdProblem>> = {
    ...Object.fromEntries(THRESHOLD_FIELDS.filter((field) => read(field) === null).map((field) => [field, "range"])),
    ...(weeklyHoursHigh != null && weeklyHoursOver != null && weeklyHoursOver <= weeklyHoursHigh ? { weeklyHoursOver: "order" as const } : {}),
    ...(patientsHigh != null && patientsOver != null && patientsOver <= patientsHigh ? { patientsOver: "order" as const } : {}),
  };
  if (Object.keys(problems).length > 0 || weeklyHoursHigh == null || weeklyHoursOver == null || patientsHigh == null || patientsOver == null || nightPercent == null || minRestHours == null) return { ok: false, problems };
  return { ok: true, value: { weeklyHoursHigh, weeklyHoursOver, patientsHigh, patientsOver, minRestHours, nightRatioHigh: nightPercent / 100 } };
}

/** What `org_set_absence` refuses, said before sending. */
export const ABSENCE_MAX_DAYS = 366;
export const ABSENCE_MAX_AHEAD_DAYS = 730;
export type AbsenceProblem = "missing" | "order" | "past" | "tooLong" | "tooFar";
export function absenceProblem(startsOn: string, endsOn: string, today: string): AbsenceProblem | null {
  if (!isDay(startsOn) || !isDay(endsOn)) return "missing";
  if (endsOn < startsOn) return "order";
  if (endsOn < today) return "past";
  if (endsOn >= addDays(startsOn, ABSENCE_MAX_DAYS)) return "tooLong";
  return startsOn > addDays(today, ABSENCE_MAX_AHEAD_DAYS) ? "tooFar" : null;
}
