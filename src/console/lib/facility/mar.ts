import type { ControlledMed, HandoverNote, MarMedication, MarSlot, SlotState } from "../../types/facilityMeds";
import { addDays } from "../format";
import { isDay } from "../schedule/week";

/** The administration chart (CARE-HOME-API §11.11 `org_facility_mar`): at most 31 days, never past tomorrow. */
export const MAR_MAX_DAYS = 31;
export const MAR_SPANS = ["7", "14", "31"] as const;
export type MarSpan = (typeof MAR_SPANS)[number];
export const MAR_DEFAULT_SPAN: MarSpan = "7";

export interface MarRange { from: string; to: string }
/** The last `span` days, today included. */
export const spanRange = (today: string, span: MarSpan): MarRange => ({ from: addDays(today, 1 - Number(span)), to: today });

const DAY_MS = 86_400_000;
const dayCount = (range: MarRange): number => Math.round((Date.parse(`${range.to}T00:00:00Z`) - Date.parse(`${range.from}T00:00:00Z`)) / DAY_MS) + 1;

/** Why a range cannot be asked for (a key under `console:facility.meds.mar.range`), or null. */
export function marRangeError(range: MarRange, today: string): "invalid" | "order" | "tooLong" | "future" | null {
  if (!isDay(range.from) || !isDay(range.to)) return "invalid";
  if (range.from > range.to) return "order";
  if (dayCount(range) > MAR_MAX_DAYS) return "tooLong";
  return range.to > addDays(today, 1) ? "future" : null;
}

/** Every day of the range, in order (the server sends only the days that have a slot). */
export const daysOf = (range: MarRange): string[] => Array.from({ length: dayCount(range) }, (_, index) => addDays(range.from, index));

export interface MarRow { doseTime: string; byDay: ReadonlyMap<string, MarSlot> }
/** One row per time of day of a medication, earliest first; a cell is the slot of that day at that time. */
export function marRows(medication: MarMedication): MarRow[] {
  const times = [...new Set(medication.days.flatMap((day) => day.slots.map((slot) => slot.doseTime)))].sort();
  return times.map((doseTime) => ({
    doseTime,
    byDay: new Map(medication.days.flatMap((day) => day.slots.filter((slot) => slot.doseTime === doseTime).map((slot) => [day.day, slot] as const))),
  }));
}

/** States that are worked out from today's schedule and order, not read from a record (the contract calls them estimates). */
export const DERIVED_STATES: readonly SlotState[] = ["missed", "not_expected"];

/** Stock minus book balance; null while either is unknown. */
export const stockGap = (med: Pick<ControlledMed, "currentQuantity" | "balance">): number | null =>
  med.currentQuantity === null || med.balance === null ? null : med.currentQuantity - med.balance;

/** Book and stock disagree: the server's flag, or a gap the two numbers show. */
export const isMismatched = (med: Pick<ControlledMed, "currentQuantity" | "balance" | "isStockDifferent">): boolean => med.isStockDifferent || (stockGap(med) ?? 0) !== 0;
export const mismatchCount = (meds: readonly Pick<ControlledMed, "currentQuantity" | "balance" | "isStockDifferent">[]): number => meds.filter(isMismatched).length;

/** Open tasks first, then the newest note. */
export const sortNotes = (notes: readonly HandoverNote[]): HandoverNote[] =>
  [...notes].sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || b.createdAt.localeCompare(a.createdAt));
export const isOpen = (note: HandoverNote): boolean => note.isOpenTask && note.closedAt === null;
