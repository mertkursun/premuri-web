import { CAPABILITIES, type CapabilitySet, type ClinicalTitle, type StaffCapabilityRow } from "../../types/facility";

/** Capabilities of unit staff. The defaults mirror `org_default_capabilities` (20270201000004): only two titles carry any. */
const WITH_DEFAULTS: readonly ClinicalTitle[] = ["nurse", "health_officer"];

export function defaultCapabilities(title: ClinicalTitle | null): CapabilitySet {
  const isHealth = title !== null && WITH_DEFAULTS.includes(title);
  return { can_administer_meds: isHealth, can_witness_controlled: isHealth, can_edit_orders: false, can_approve_care_plan: false, can_lead_shift: isHealth };
}

/** What the person may do: the row set by hand when there is one, the title's defaults otherwise. */
export const effectiveCapabilities = (row: StaffCapabilityRow | undefined, title: ClinicalTitle | null): { capabilities: CapabilitySet; isCustom: boolean } =>
  row ? { capabilities: row.capabilities, isCustom: true } : { capabilities: defaultCapabilities(title), isCustom: false };

export const sameCapabilities = (a: CapabilitySet, b: CapabilitySet): boolean => CAPABILITIES.every((key) => a[key] === b[key]);
export const changedCapabilities = (before: CapabilitySet, after: CapabilitySet) => CAPABILITIES.filter((key) => before[key] !== after[key]);
