import type { CareProfile, ModuleOverrides, OverrideModule } from "../../types/facility";

/**
 * What a facility may open for a care profile (CARE-HOME-API §10): only a module that is closed or optional there.
 * A module that is already open cannot be closed. Mirrors `facility_profile_modules`; the contract test compares.
 */
export const OPENABLE_MODULES: Record<CareProfile, readonly OverrideModule[]> = {
  independent: ["fluid", "nutrition", "toileting", "bathing", "care_gap", "checkin"],
  assisted: ["fluid", "nutrition", "toileting", "bathing", "checkin"],
  full_care: ["free_exit", "checkin"],
};

export const isOpened = (overrides: ModuleOverrides, profile: CareProfile, module: OverrideModule): boolean => overrides[profile]?.[module] === true;

/** A new object with one cell opened or closed; a profile with nothing opened leaves no empty entry behind. */
export function withOverride(overrides: ModuleOverrides, profile: CareProfile, module: OverrideModule, isOn: boolean): ModuleOverrides {
  const cells = Object.fromEntries(Object.entries({ ...overrides[profile], [module]: isOn }).filter(([, value]) => value === true));
  const { [profile]: _dropped, ...others } = overrides;
  return Object.keys(cells).length > 0 ? { ...others, [profile]: cells } : others;
}

/** "HH:MM", 00:00–23:59: "time" | null. */
export const timeError = (text: string): string | null => (/^([01]\d|2[0-3]):[0-5]\d$/.test(text.trim()) ? null : "time");
