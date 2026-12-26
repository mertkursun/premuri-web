import { isRow, str } from "../call";
import { getSupabase } from "../supabase";

/**
 * Is this organisation in facility mode? One cheap read of `organizations.facility_mode_from` (20270201000001; null =
 * no facility mode). Anything else than a past instant is "off": a missing column (the migration is not applied), a
 * refused read, a lost connection, an unreadable value. Never throws, never an error state.
 *
 * The global switch (`enterprise_settings.facility_enabled`) is not read here: with it off every facility function
 * answers FACILITY_DISABLED, which turns the cached answer off (`setModeGoneListener`).
 */
export async function fetchFacilityMode(orgId: string, now: Date = new Date()): Promise<boolean> {
  try {
    const { data, error } = await getSupabase().from("organizations").select("facility_mode_from").eq("id", orgId).maybeSingle();
    if (error || !isRow(data)) return false;
    const from = Date.parse(str(data.facility_mode_from) ?? "");
    return Number.isFinite(from) && from <= now.getTime();
  } catch {
    return false;
  }
}
