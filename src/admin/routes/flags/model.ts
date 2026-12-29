export interface Switch {
  key: "nudges" | "contact_match" | "org_demo_entry";
  /** The server setting's value; null when unset. */
  secret: string | null;
  isBlocked: boolean;
  isActive: boolean;
  updatedAt: string | null;
}

export interface Flags {
  switches: Switch[];
  facility: {
    isEnabled: boolean;
    carerStepEnforced: boolean;
    carerPermitEnforced: boolean;
    facilityModeOrgs: number;
    carerStepOrgs: number;
  } | null;
}
