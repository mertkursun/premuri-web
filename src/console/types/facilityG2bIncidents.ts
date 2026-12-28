import type { ResidentStatus } from "./facility";

/** Gaps plan 2B, incidents (CARE-HOME-API §13.3–§13.5). */

/** §13.4: a dose conflict that kept both records. No medication, no dose time, no note: the server answers none. */
export interface IncidentSuggestion { conflictId: string; orgPatientId: string; residentName: string; unitId: string | null; unitName: string | null; receivedAt: string }

/** What a suggestion fills in before anybody writes: the kind, the resident and the moment. The rest stays empty. */
export interface IncidentPrefill { conflictId: string; orgPatientId: string; residentName: string; occurredAt: string }

/** What could not be done after the incident itself was saved: the incident stays, and the page says what is left. */
export interface IncidentSaveAfter { hasMissingFailure: boolean; unlinkedConflictId: string | null }

/** §13.3. */
export interface MarkMissingResult { status: "ok" | "already"; residentStatus: ResidentStatus | null }

/** §13.5. */
export const FAMILY_DECISIONS = ["sent", "skipped"] as const;
export type FamilyDecision = (typeof FAMILY_DECISIONS)[number];
/** What happened to the push after the decision "sent": waiting for the server run, handed over, or reached nobody. */
export const FAMILY_DELIVERIES = ["pending", "sent", "failed"] as const;
export type FamilyDelivery = (typeof FAMILY_DELIVERIES)[number];
export interface IncidentFamilyState {
  facilityEnabled: boolean;
  residentOn: boolean;
  decision: FamilyDecision | null;
  decidedAt: string | null;
  decidedByName: string | null;
  recipientCount: number;
  canDecide: boolean;
  /** null: no decision "sent", or a server that does not report the result yet. */
  delivery: FamilyDelivery | null;
  pushedAt: string | null;
  pushedCount: number | null;
}
export const FAMILY_NOTIFY_STATUSES = ["queued", "already", "no_recipients"] as const;
export type FamilyNotifyStatus = (typeof FAMILY_NOTIFY_STATUSES)[number];
