import { ROUND_ALERT_STATUSES, ROUND_COUNT_KEYS, type RoundCell, type RoundCountKey, type RoundStatus, type RoundUnit } from "../../types/facilityRounds";
import { oneOf, str, strict, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { runFacilityMed } from "./call";
import { clock, rowOf, whole } from "./medParse";

/** Parsers of `org_facility_round_status` (CARE-HOME-API §11.11a). A count that cannot be read fails the answer: a grid with a silent gap would read as "no dose". */
function parseCell(r: Row): RoundCell | null {
  const hasTime = r.round_time !== null && r.round_time !== undefined;
  const roundTime = hasTime ? clock(r.round_time) : null;
  if (hasTime && !roundTime) return null;
  const pairs = ROUND_COUNT_KEYS.map((key) => [key, whole(r[key])] as const);
  if (pairs.some(([, value]) => value === null || value < 0)) return null;
  const counts = Object.fromEntries(pairs) as Record<RoundCountKey, number>;
  return { roundTime, counts, alertStatus: oneOf(ROUND_ALERT_STATUSES, r.alert_status) };
}

function parseUnit(r: Row): RoundUnit | null {
  const unitId = str(r.unit_id);
  const rounds = strict(r.rounds, parseCell);
  if (!unitId || !rounds) return null;
  return { unitId, unitName: str(r.unit_name) ?? "", residents: whole(r.residents) ?? 0, rounds };
}

export function parseRoundStatus(data: unknown): RoundStatus | null {
  const r = rowOf(data);
  const day = str(r?.day);
  const today = str(r?.today);
  const units = strict(r?.units, parseUnit);
  if (!r || !day || !today || !units) return null;
  const roundTimes = Array.isArray(r.round_times) ? r.round_times.map(clock).filter((time): time is string => time !== null) : [];
  return { day, today, timezone: str(r.timezone), roundTimes, roundGraceMin: whole(r.round_grace_min) ?? 0, units };
}

/**
 * Counts per unit and round of one facility day (`day` null = the facility's today; the server takes today ± 1 day).
 * One audit row per call: asked when the tab opens, when the question changes and when the user refreshes.
 */
export const fetchRoundStatus = (facilityId: string, unitId: string | null, day: string | null): Promise<OrgResult<RoundStatus>> =>
  runFacilityMed(() => getSupabase().rpc("org_facility_round_status", { p_facility_id: facilityId, p_unit_id: unitId, p_day: day }), parseRoundStatus);
