/**
 * The round status of a facility day (CARE-HOME-API §11.11a `org_facility_round_status`, `…28`): numbers per unit and
 * round time. The answer names no resident, no medication and no person.
 */
export const ROUND_COUNT_KEYS = ["planned", "given", "not_given", "pending", "late", "not_expected", "postponed"] as const;
export type RoundCountKey = (typeof ROUND_COUNT_KEYS)[number];
/** The four states every planned dose that is expected falls into; with `not_expected` they add up to `planned`. */
export const ROUND_MAIN_KEYS = ["given", "not_given", "pending", "late"] as const satisfies readonly RoundCountKey[];
export type RoundMainKey = (typeof ROUND_MAIN_KEYS)[number];
export const ROUND_ALERT_STATUSES = ["open", "acknowledged", "resolved"] as const;
export type RoundAlertStatus = (typeof ROUND_ALERT_STATUSES)[number];
/** How far from the facility's today the server answers (`p_day` within ±1 day; older days are refused). */
export const ROUND_DAY_REACH = 1;

export interface RoundCell {
  /** "HH:MM"; null = doses later than the last round of the day. */
  roundTime: string | null;
  counts: Record<RoundCountKey, number>;
  /** The `round_late` alert of this unit and round, if one was opened. */
  alertStatus: RoundAlertStatus | null;
}
export interface RoundUnit { unitId: string; unitName: string; residents: number; rounds: RoundCell[] }
export interface RoundStatus { day: string; today: string; timezone: string | null; roundTimes: string[]; roundGraceMin: number; units: RoundUnit[] }
