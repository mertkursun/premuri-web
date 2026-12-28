import { ROUND_DAY_REACH, type RoundCell, type RoundMainKey, type RoundStatus, type RoundUnit } from "../../types/facilityRounds";
import { addDays } from "../format";

/** The days the round status can be asked for: the facility's yesterday, today and tomorrow, in order. */
export const ROUND_DAY_OFFSETS = Array.from({ length: 2 * ROUND_DAY_REACH + 1 }, (_, index) => index - ROUND_DAY_REACH);
export const roundDays = (today: string): string[] => ROUND_DAY_OFFSETS.map((offset) => addDays(today, offset));

/** Key of the column that holds the doses later than the last round of the day (`round_time: null`). */
export const AFTER_LAST_ROUND = "after";
export const roundKey = (roundTime: string | null): string => roundTime ?? AFTER_LAST_ROUND;

/**
 * The columns of the grid: the facility's round times in order (a time only a unit's answer names is kept too), then
 * the "after the last round" column when a unit has such doses.
 */
export function roundColumns(status: RoundStatus): (string | null)[] {
  const answered = status.units.flatMap((unit) => unit.rounds.map((cell) => cell.roundTime));
  const times = [...new Set([...status.roundTimes, ...answered.filter((time): time is string => time !== null)])].sort();
  return answered.includes(null) ? [...times, null] : times;
}

export const cellOf = (unit: RoundUnit, roundTime: string | null): RoundCell | null => unit.rounds.find((cell) => cell.roundTime === roundTime) ?? null;

export type RoundMainCounts = Record<RoundMainKey, number>;

/** The four main states of every round of every unit, added up: what the day's summary tiles and bar show. */
export function dayTotals(status: RoundStatus): RoundMainCounts {
  const zero: RoundMainCounts = { given: 0, not_given: 0, pending: 0, late: 0 };
  return status.units
    .flatMap((unit) => unit.rounds)
    .reduce<RoundMainCounts>((sum, cell) => ({ given: sum.given + cell.counts.given, not_given: sum.not_given + cell.counts.not_given, pending: sum.pending + cell.counts.pending, late: sum.late + cell.counts.late }), zero);
}
