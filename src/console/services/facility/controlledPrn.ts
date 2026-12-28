import type { ControlledPrnItem, ControlledPrnList, PrnDoseInput, PrnDoseResult, WitnessOption } from "../../types/facilityMeds";
import { list, str, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { runFacilityMed } from "./call";
import { flag, place, rowOf, whole } from "./medParse";

/** The witnessed as-needed dose of the console (20270209000001). The list writes one audit row per call. */
function parsePending(value: unknown): ControlledPrnItem["pending"] {
  const r = rowOf(value);
  const expiresAt = str(r?.expires_at);
  return r && expiresAt ? { witnessName: str(r.witness_name), expiresAt } : null;
}

function parseItem(r: Row): ControlledPrnItem | null {
  const medicationId = str(r.medication_id);
  const residentName = str(r.resident_name);
  const name = str(r.name);
  if (!medicationId || !residentName || !name) return null;
  return {
    medicationId, residentName, name, dosage: str(r.dosage), indication: str(r.indication), currentQuantity: whole(r.current_quantity),
    minIntervalMin: whole(r.prn_min_interval_min), maxPerDay: whole(r.prn_max_per_day), lastGivenAt: str(r.last_given_at),
    givenToday: whole(r.given_today) ?? 0, pending: parsePending(r.pending), ...place(r),
  };
}

const parseWitness = (r: Row): WitnessOption | null => {
  const userId = str(r.user_id);
  return userId ? { userId, name: str(r.display_name) ?? "", unitName: str(r.unit_name) } : null;
};

export function parseControlledPrn(data: unknown): ControlledPrnList | null {
  const r = rowOf(data);
  if (!r || !Array.isArray(r.items) || !Array.isArray(r.witnesses)) return null;
  return { canRecord: flag(r.can_record), isScanRequired: flag(r.is_scan_required), items: list(r.items, parseItem), witnesses: list(r.witnesses, parseWitness) };
}

export function parsePrnDose(data: unknown): PrnDoseResult | null {
  const r = rowOf(data);
  switch (r?.status) {
    case "given":
    case "already":
    case "order_inactive":
    case "self_mode":
      return { status: r.status };
    case "limit":
      return { status: "limit", kind: r.kind === "daily" ? "daily" : "interval", nextAt: str(r.next_at) };
    case "locked":
      return { status: "locked", givenAt: str(r.given_at), giverName: str(r.giver_name) };
    default:
      return null;
  }
}

export const fetchControlledPrn = (facilityId: string, unitId: string | null): Promise<OrgResult<ControlledPrnList>> =>
  runFacilityMed(() => getSupabase().rpc("org_facility_controlled_prn", { p_facility_id: facilityId, p_unit_id: unitId }), parseControlledPrn);

/** `clientId` is one per form: a second send of it writes nothing. */
export const giveControlledPrn = (input: PrnDoseInput): Promise<OrgResult<PrnDoseResult>> =>
  runFacilityMed(
    () =>
      getSupabase().rpc("facility_console_give_prn", {
        p_medication_id: input.medicationId, p_client_id: input.clientId, p_reason_code: input.reason,
        p_witness_user_id: input.witnessUserId, p_note: input.note, p_confirm_over_limit: input.isOverLimit,
      }),
    parsePrnDose,
  );
