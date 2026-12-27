import {
  ADMIN_MODES, CONFLICT_OUTCOMES, CONFLICT_RESOLUTIONS, MAR_TOTAL_KEYS, ORDER_STATUSES, SLOT_STATES, VOID_KINDS, VOID_WHATS, WITNESS_STATUSES,
  type Mar, type MarConflict, type MarDay, type MarMedication, type MarOtherDose, type MarPrn, type MarSlot, type MarTotalKey, type MarVoid,
} from "../../types/facilityMeds";
import { list, oneOf, str, type Row } from "../call";
import { clock, flag, place, rowOf, whole } from "./medParse";

/** Parsers of `org_facility_mar` (CARE-HOME-API §11.11). A slot or a day the console cannot read fails the chart: a chart with a silent gap would read as "nothing was due". */
function parseSlot(r: Row): MarSlot | null {
  const doseTime = clock(r.dose_time);
  const state = oneOf(SLOT_STATES, r.state);
  if (!doseTime || !state) return null;
  return {
    doseTime, state, isPlanned: flag(r.is_planned), isPrompted: flag(r.is_prompted), reasonCode: str(r.reason_code), note: str(r.note),
    recordedByName: str(r.recorded_by_name), recordedAt: str(r.recorded_at), isFromQueue: str(r.client_recorded_at) !== null,
    witnessStatus: oneOf(WITNESS_STATUSES, r.witness_status), witnessName: str(r.witness_name), conflicts: whole(r.conflicts) ?? 0,
  };
}

function parseDay(r: Row): MarDay | null {
  const day = str(r.day);
  if (!day || !Array.isArray(r.slots)) return null;
  const slots = list(r.slots, parseSlot);
  return slots.length === r.slots.length ? { day, slots } : null;
}

function parsePrn(r: Row): MarPrn | null {
  const logId = str(r.log_id);
  const givenAt = str(r.given_at);
  if (!logId || !givenAt) return null;
  return { logId, givenAt, givenByName: str(r.given_by_name), reasonCode: str(r.reason_code), note: str(r.note), isOverLimit: flag(r.is_over_limit), followupDueAt: str(r.followup_due_at), followupAt: str(r.followup_at), followupNote: str(r.followup_note), followupByName: str(r.followup_by_name), witnessStatus: oneOf(WITNESS_STATUSES, r.witness_status), witnessName: str(r.witness_name) };
}

function parseOther(r: Row): MarOtherDose | null {
  const logId = str(r.log_id);
  const givenAt = str(r.given_at);
  return logId && givenAt ? { logId, givenAt, givenByName: str(r.given_by_name) } : null;
}

function parseMedication(r: Row): MarMedication | null {
  const medicationId = str(r.medication_id);
  const name = str(r.name);
  if (!medicationId || !name || !Array.isArray(r.days)) return null;
  const days = list(r.days, parseDay);
  if (days.length !== r.days.length) return null;
  const o = rowOf(r.order);
  const status = oneOf(ORDER_STATUSES, o?.status);
  const adminMode = oneOf(ADMIN_MODES, o?.admin_mode);
  const order = o && status && adminMode ? { status, adminMode, isPrn: flag(o.is_prn), isControlled: flag(o.is_controlled), isVerified: flag(o.is_verified) } : null;
  return { medicationId, name, dosage: str(r.dosage), isArchived: flag(r.is_archived), isDeleted: flag(r.is_deleted), order, days, prn: list(r.prn, parsePrn), otherDoses: list(r.other_doses, parseOther) };
}

function parseVoid(r: Row): MarVoid | null {
  const medicationId = str(r.medication_id);
  const kind = oneOf(VOID_KINDS, r.kind);
  const what = oneOf(VOID_WHATS, r.what);
  const voidedAt = str(r.voided_at);
  if (!medicationId || !kind || !what || !voidedAt) return null;
  return { medicationId, doseDate: str(r.dose_date), doseTime: clock(r.dose_time), kind, what, recordedByName: str(r.recorded_by_name), voidedByName: str(r.voided_by_name), isBySystem: str(r.voided_by) === null, voidedAt };
}

function parseConflict(r: Row): MarConflict | null {
  const conflictId = str(r.conflict_id);
  const medicationId = str(r.medication_id);
  const doseDate = str(r.dose_date);
  const doseTime = clock(r.dose_time);
  const outcome = oneOf(CONFLICT_OUTCOMES, r.outcome);
  const receivedAt = str(r.received_at);
  if (!conflictId || !medicationId || !doseDate || !doseTime || !outcome || !receivedAt) return null;
  return { conflictId, medicationId, doseDate, doseTime, outcome, recordedByName: str(r.recorded_by_name), receivedAt, resolution: oneOf(CONFLICT_RESOLUTIONS, r.resolution), resolvedByName: str(r.resolved_by_name) };
}

function parseTotals(value: unknown): Record<MarTotalKey, number> | null {
  const r = rowOf(value);
  if (!r) return null;
  const pairs = MAR_TOTAL_KEYS.map((key) => [key, whole(r[key])] as const);
  return pairs.every(([, count]) => count !== null) ? (Object.fromEntries(pairs) as Record<MarTotalKey, number>) : null;
}

export function parseMar(data: unknown): Mar | null {
  const r = rowOf(data);
  if (!r) return null;
  const orgPatientId = str(r.org_patient_id);
  const displayName = str(r.display_name);
  const from = str(r.from);
  const to = str(r.to);
  const today = str(r.today);
  const totals = parseTotals(r.totals);
  if (!orgPatientId || !displayName || !from || !to || !today || !totals || !Array.isArray(r.medications)) return null;
  const medications = list(r.medications, parseMedication);
  if (medications.length !== r.medications.length) return null;
  return { orgPatientId, displayName, birthYear: whole(r.birth_year), from, to, today, roundGraceMin: whole(r.round_grace_min) ?? 0, totals, medications, voids: list(r.voids, parseVoid), conflicts: list(r.conflicts, parseConflict), ...place(r) };
}
