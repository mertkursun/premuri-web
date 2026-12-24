import { LOCATION_MODES, RETENTION_KEYS, type OrgPolicy, type OrgSettings, type OrgSettingsPatch } from "../types/org";
import { isRow, num, oneOf, run, str } from "./call";
import { orgError } from "./errors";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

const COLUMNS = "name, legal_name, timezone, controller_contact_email, visit_location_mode, ai_enabled, dpa_version, dpa_accepted_at, dpa_accepted_by";

export function parseSettings(data: unknown): OrgSettings | null {
  if (!isRow(data)) return null;
  const name = str(data.name);
  const legalName = str(data.legal_name);
  const timezone = str(data.timezone);
  const locationMode = oneOf(LOCATION_MODES, data.visit_location_mode);
  if (!name || !legalName || !timezone || !locationMode) return null;
  return {
    name, legalName, timezone, locationMode,
    controllerEmail: str(data.controller_contact_email),
    isAiEnabled: data.ai_enabled === true,
    dpaVersion: str(data.dpa_version),
    dpaAcceptedAt: str(data.dpa_accepted_at),
    dpaAcceptedBy: str(data.dpa_accepted_by),
  };
}

export const fetchSettings = (orgId: string): Promise<OrgResult<OrgSettings>> => run(() => getSupabase().from("organizations").select(COLUMNS).eq("id", orgId).maybeSingle(), parseSettings);

export const fetchPolicy = (): Promise<OrgResult<OrgPolicy>> =>
  run(
    () => getSupabase().from("enterprise_settings").select(`dpa_version, ${RETENTION_KEYS.join(", ")}`).maybeSingle(),
    (data) => {
      const dpaVersion = isRow(data) ? str(data.dpa_version) : null;
      if (!isRow(data) || !dpaVersion) return null;
      return { dpaVersion, retention: Object.fromEntries(RETENTION_KEYS.flatMap((key) => (num(data[key]) === null ? [] : [[key, num(data[key])]]))) };
    },
  );

/** Only an owner's update reaches a row; for anyone else the server answers with none. The audit row comes from a trigger. */
export async function updateSettings(orgId: string, patch: OrgSettingsPatch): Promise<OrgResult<true>> {
  const result = await run(() => getSupabase().from("organizations").update(patch).eq("id", orgId).select("id"), (data) => (Array.isArray(data) ? { size: data.length } : null));
  if (!result.ok) return result;
  return result.data.size > 0 ? { ok: true, data: true } : { ok: false, error: orgError("NOT_ALLOWED") };
}
