import type { OrgRole } from "./org";

/** Someone who took a family or patient seat in a waiting carer's groups lately (`org_staff_recent_joins`). */
export const JOIN_ROLES = ["patient", "admin", "caregiver", "viewer"] as const;
export interface RecentJoin {
  seatId: string;
  groupId: string;
  patientName: string | null;
  personName: string | null;
  role: (typeof JOIN_ROLES)[number];
  joinedAt: string;
  /** Null = the records do not say; never the same as false. */
  isInvitedByThisPerson: boolean | null;
  /** Decided by the server for the signed-in user. */
  canRemove: boolean;
}

/** Where a member stands with the second step in the mobile app (`org_staff_step_status`, 20270110000028). */
export const STEP_STATES = ["not_enrolled", "enrolled", "reset_pending", "confirm_wait"] as const;
export type StepState = (typeof STEP_STATES)[number];
export interface StepStatus {
  memberId: string;
  name: string | null;
  role: OrgRole;
  state: StepState;
  enrolledAt: string | null;
  /** Null = no app version that knows the step has been seen for this person. */
  clientSeenAt: string | null;
  resetAt: string | null;
  confirmedAt: string | null;
  confirmedBy: string | null;
  /** The server's word: waiting, with a new code, and not the reader's own row. */
  canConfirm: boolean;
  /** The organization must use the step now; the same on every row. False when the server does not say. */
  isRequired: boolean;
}
