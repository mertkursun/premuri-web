/** Notification rules, personal preferences and deliveries (gap plan G19–G23; `20270120000005_org_notifications.sql`). */
export const NOTIFY_KINDS = ["sos", "checkin_missed", "visit_missed", "dose_late", "stock_low", "consent_change", "invite_expiring", "contract_ending"] as const;
export type NotifyKind = (typeof NOTIFY_KINDS)[number];
export const NOTIFY_TARGETS = ["on_call", "team_coordinators", "coordinators", "managers", "owners"] as const;
export type NotifyTarget = (typeof NOTIFY_TARGETS)[number];
export const NOTIFY_CHANNELS = ["email", "push", "sms"] as const;
export type NotifyChannel = (typeof NOTIFY_CHANNELS)[number];
export const NOTIFY_MODES = ["delay", "daily"] as const;
export type NotifyMode = (typeof NOTIFY_MODES)[number];
export const NOTIFY_STEPS = [1, 2, 3] as const;
export type NotifyStep = (typeof NOTIFY_STEPS)[number];

export interface NotifyRule {
  kind: NotifyKind;
  step: NotifyStep;
  channel: NotifyChannel;
  /** 1–5 groups of people. */
  targets: NotifyTarget[];
  /** `delay` = `afterMinutes` after the alert opened; `daily` = one summary a day at `dailyAt`. */
  mode: NotifyMode;
  afterMinutes: number;
  /** `HH:MM` in the organization's time; null for a delayed rule. */
  dailyAt: string | null;
  ignoresQuietHours: boolean;
}

export const STAFF_MODES = ["all", "on_shift"] as const;
export interface NotifyPrefs {
  emailKinds: NotifyKind[];
  quietFrom: string | null;
  quietTo: string | null;
  staffMode: (typeof STAFF_MODES)[number];
  /** Kinds nobody can switch off for themselves. */
  lockedKinds: NotifyKind[];
  timeZone: string;
}

export const DELIVERY_STATUSES = ["sent", "failed", "skipped_quiet"] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];
export interface Delivery {
  id: string;
  kind: NotifyKind;
  /** Set for a delivery about one alert; null for a daily summary. */
  alertId: string | null;
  alertCount: number;
  step: NotifyStep;
  channel: NotifyChannel;
  status: DeliveryStatus;
  sentAt: string;
}
export interface Deliveries { unread: number; rows: Delivery[] }
/** A row of "all deliveries": the same fields plus who it went to. Owner and manager only. */
export interface OrgDelivery extends Delivery { userId: string }
export interface OrgDeliveryPage { rows: OrgDelivery[]; nextFrom: number | null }
