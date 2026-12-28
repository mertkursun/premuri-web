import { Ban, Check, CircleDashed, Clock, Minus, TriangleAlert, type LucideIcon } from "lucide-react";
import type { RoundCountKey } from "../../../types/facilityRounds";

/** One shape per count: the grid and the day's tiles read without colour. */
export const ROUND_COUNT_ICON: Record<Exclude<RoundCountKey, "planned">, LucideIcon> = { given: Check, not_given: Ban, pending: CircleDashed, late: TriangleAlert, not_expected: Minus, postponed: Clock };
