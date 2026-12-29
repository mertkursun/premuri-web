export const LEAD_STATUSES = ["new", "called", "quoted", "trial_opened", "won", "lost"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export interface Lead {
  id: string;
  orgName: string;
  contactName: string;
  email: string;
  phone: string | null;
  orgType: "home_care" | "care_home" | "nursing_home" | "other";
  patientBand: string | null;
  staffBand: string | null;
  formNote: string | null;
  createdAt: string;
  status: LeadStatus;
  note: string | null;
  orgId: string | null;
}
