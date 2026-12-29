export const ORG_TYPES = ["home_care", "care_home", "nursing_home", "mixed", "other"] as const;
export type OrgType = (typeof ORG_TYPES)[number];
export type ContractState = "active" | "grace" | "ended";

export interface OrgSummary {
  id: string;
  name: string;
  legalName: string;
  orgType: OrgType | null;
  facilityMode: boolean;
  contractState: ContractState;
  endsOn: string | null;
  seatLimit: number | null;
  activeStaff: number;
  /** People registered in the console now, consent or not: the number the price is multiplied by. */
  personCount: number;
  consentedCount: number;
  lastMonth: { month: string; total: number; currency: string } | null;
  hasOwner: boolean;
  isDemo: boolean;
}

export interface Contract {
  id: string;
  isTrial: boolean;
  currency: string;
  /** One registered person per month, without VAT. */
  patientPrice: number;
  seatLimit: number;
  startsOn: string;
  endsOn: string | null;
  graceDays: number;
}

export interface Invoice {
  month: string;
  amount: number;
  currency: string;
  invoiceNo: string | null;
  invoicedAt: string | null;
  paidAt: string | null;
}

export interface OrgDetail extends OrgSummary {
  taxId: string | null;
  contactEmail: string;
  currency: string;
  createdAt: string;
  dpaAcceptedAt: string | null;
  carerStepFrom: string | null;
  facilityEnabled: boolean;
  salesNote: string | null;
  owners: { name: string | null; email: string }[];
  /** The newest owner invitation that was not withdrawn. */
  ownerInvite: OwnerInvite | null;
  contracts: Contract[];
  invoices: Invoice[];
}

export interface OwnerInvite {
  email: string;
  sentAt: string;
  expiresAt: string;
  state: "pending" | "accepted" | "expired";
}

export const STATE_TONE: Record<ContractState, string> = {
  active: "pc-tag pc-tag--success",
  grace: "pc-tag pc-tag--warning",
  ended: "pc-tag pc-tag--danger",
};

/** The chosen label and the care home switch should tell the same story. */
export function isModeMismatch({ orgType, facilityMode }: Pick<OrgSummary, "orgType" | "facilityMode">): boolean {
  if (orgType === "home_care") return facilityMode;
  if (orgType === "care_home" || orgType === "nursing_home") return !facilityMode;
  return false;
}
