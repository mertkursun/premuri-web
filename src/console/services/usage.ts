import type { OrgContract, UsageMonth } from "../types/org";
import { list, numeric, run, runPaged, str, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

export function parseUsage(r: Row): UsageMonth | null {
  const month = str(r.month);
  const currency = str(r.currency);
  const patientMonths = numeric(r.patient_months);
  const patientUnit = numeric(r.patient_unit);
  const net = numeric(r.total);
  const vatRate = numeric(r.vat_rate);
  const vat = numeric(r.vat_amount);
  const total = numeric(r.gross_total);
  if (!month || !currency || patientMonths === null || patientUnit === null || net === null || vatRate === null || vat === null || total === null) return null;
  return { month, currency, patientMonths, patientUnit, net, vatRate, vat, total };
}

/** Closed months, newest first (owner only by row security). */
export const fetchUsage = (orgId: string): Promise<OrgResult<UsageMonth[]>> =>
  runPaged((from, to) => getSupabase().from("org_usage_monthly").select("month, patient_months, currency, patient_unit, total, vat_rate, vat_amount, gross_total").eq("org_id", orgId).order("month", { ascending: false }).range(from, to), parseUsage);

/** The running month as SQL counts it so far (owner); the console never multiplies prices itself. No row = no contract this month. */
export const fetchUsageEstimate = (orgId: string): Promise<OrgResult<{ usage: UsageMonth | null }>> =>
  run(
    () => getSupabase().rpc("org_usage_estimate", { p_org_id: orgId }),
    (data) => (Array.isArray(data) ? (data.length === 0 ? { usage: null } : list(data, parseUsage).map((usage) => ({ usage }))[0] ?? null) : null),
  );

const parseContract = (r: Row): OrgContract | null => {
  const planCode = str(r.plan_code);
  const startsOn = str(r.starts_on);
  return planCode && startsOn ? { planCode, startsOn, endsOn: str(r.ends_on) } : null;
};

/** The contract in force, or the last one that began. */
export const fetchContract = (orgId: string, today: string): Promise<OrgResult<{ contract: OrgContract | null }>> =>
  run(
    () => getSupabase().from("org_contracts").select("plan_code, starts_on, ends_on").eq("org_id", orgId).lte("starts_on", today).order("starts_on", { ascending: false }).limit(1),
    (data) => (Array.isArray(data) ? { contract: list(data, parseContract)[0] ?? null } : null),
  );
