import { RESIDENT_STATUSES } from "../../types/facility";
import { UNIT_MAR_STATES, type UnitMar, type UnitMarFormat, type UnitMarMedication, type UnitMarPrn, type UnitMarResident, type UnitMarSlot } from "../../types/facilityGaps2";
import { isRow, oneOf, str, strict, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { runFacilityMed } from "./call";

/** A unit's medication chart of one day (CARE-HOME-API §12.6), for the print view only. */
const hhmm = (value: unknown): string | null => (typeof value === "string" && /^\d{2}:\d{2}/.test(value) ? value.slice(0, 5) : null);

function parseSlot(r: Row): UnitMarSlot | null {
  const doseTime = hhmm(r.dose_time);
  const state = oneOf(UNIT_MAR_STATES, r.state);
  return doseTime && state ? { doseTime, state, givenAt: str(r.given_at), givenByName: str(r.given_by_name), reasonCode: str(r.reason_code) } : null;
}
function parsePrn(r: Row): UnitMarPrn | null {
  const givenAt = str(r.given_at);
  return givenAt ? { givenAt, givenByName: str(r.given_by_name) } : null;
}
function parseMedication(r: Row): UnitMarMedication | null {
  const medicationId = str(r.medication_id);
  const name = str(r.name);
  const slots = strict(r.slots, parseSlot);
  const prn = strict(r.prn, parsePrn);
  if (!medicationId || !name || !slots || !prn) return null;
  const order = isRow(r.order) ? r.order : {};
  return { medicationId, name, slots, prn, dosage: str(r.dosage), route: str(order.route), isPrn: order.is_prn === true, isControlled: order.is_controlled === true };
}
function parseResident(r: Row): UnitMarResident | null {
  const orgPatientId = str(r.org_patient_id);
  const displayName = str(r.display_name);
  const status = oneOf(RESIDENT_STATUSES, r.status);
  const medications = strict(r.medications, parseMedication);
  return orgPatientId && displayName && status && medications ? { orgPatientId, displayName, status, medications, roomName: str(r.room_name), bedLabel: str(r.bed_label) } : null;
}
export function parseUnitMar(data: unknown): UnitMar | null {
  if (!isRow(data) || !Array.isArray(data.round_times)) return null;
  const unitId = str(data.unit_id);
  const unitName = str(data.unit_name);
  const day = str(data.day);
  const today = str(data.today);
  const residents = strict(data.residents, parseResident);
  if (!unitId || !unitName || !day || !today || !residents) return null;
  return { unitId, unitName, day, today, residents, timeZone: str(data.timezone) ?? "UTC", roundTimes: data.round_times.flatMap((time) => hhmm(time) ?? []), isTruncated: data.is_truncated === true };
}

/** `view` writes a `view_group` audit row, `pdf` an `export_pdf` one: the first when the view opens, the second from the print button. */
export const fetchUnitMar = (facilityId: string, unitId: string, day: string, format: UnitMarFormat): Promise<OrgResult<UnitMar>> =>
  runFacilityMed(() => getSupabase().rpc("org_facility_unit_mar", { p_facility_id: facilityId, p_unit_id: unitId, p_day: day, p_format: format }), parseUnitMar);
