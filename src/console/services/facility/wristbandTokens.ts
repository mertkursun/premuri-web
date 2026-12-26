import type { PrintBand, PrintBandList } from "../../types/facilityMeds";
import { list, str, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { anything, runFacilityMed } from "./call";
import { parseWristband } from "./medReads";
import { flag, rowOf } from "./medParse";

/**
 * The wristband codes themselves (CARE-HOME-API §11.5, §11.11). Only the print view imports this file.
 * A code is what a phone scans before a dose: it is returned to the caller and kept nowhere else — not in a URL,
 * a query key, the browser's storage, a log or an error.
 */
const CODE = /^[0-9a-f]{64}$/i;
const codeOf = (value: unknown): string | null => {
  const text = str(value);
  return text !== null && CODE.test(text) ? text : null;
};

function parsePrintBand(r: Row): PrintBand | null {
  const band = parseWristband(r);
  return band ? { ...band, token: codeOf(r.token) } : null;
}
export function parsePrintBands(data: unknown): PrintBandList | null {
  const r = rowOf(data);
  return r && Array.isArray(r.items) ? { isTruncated: flag(r.is_truncated), items: list(r.items, parsePrintBand) } : null;
}

/** The print call: the residents WITH their codes. The server writes a `scan_tokens_print` audit row for each call. */
export const fetchPrintBands = (facilityId: string, unitId: string | null): Promise<OrgResult<PrintBandList>> =>
  runFacilityMed(() => getSupabase().rpc("org_facility_scan_tokens", { p_facility_id: facilityId, p_unit_id: unitId, p_with_tokens: true }), parsePrintBands);

/** Makes a resident's code, or replaces it (`isRenew`: the printed wristband stops working). The code is not read here. */
export const issueResidentCode = (orgPatientId: string, isRenew: boolean): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("facility_resident_token", { p_org_patient_id: orgPatientId, p_renew: isRenew }), anything);

/** The same call for the print view, which draws the code it gets. Never renews: an existing code comes back as it is. */
export const issueResidentToken = (orgPatientId: string): Promise<OrgResult<string>> =>
  runFacilityMed(() => getSupabase().rpc("facility_resident_token", { p_org_patient_id: orgPatientId, p_renew: false }), (data) => codeOf(rowOf(data)?.token));
