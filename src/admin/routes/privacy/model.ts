export const KINDS = ["access", "correction", "deletion", "objection", "other"] as const;
export const CHANNELS = ["email", "in_app_support", "post", "other"] as const;
export const STATUSES = ["open", "in_progress", "answered", "refused"] as const;
export const NOTE_MAX = 500;
/** Days before the due date from which a request is called out. */
export const WARN_DAYS = 7;

export interface PrivacyRequest {
  id: string;
  kind: string;
  channel: string;
  requesterEmail: string;
  userId: string | null;
  receivedOn: string;
  dueOn: string;
  daysLeft: number;
  status: (typeof STATUSES)[number];
  note: string | null;
  closedAt: string | null;
  deletion: { status: string; executeAfter: string } | null;
}

export interface PrivacySummary {
  open: number;
  dueSoon: number;
  overdue: number;
}

export const isUrgent = (request: Pick<PrivacyRequest, "daysLeft" | "closedAt">): boolean =>
  !request.closedAt && request.daysLeft <= WARN_DAYS;
