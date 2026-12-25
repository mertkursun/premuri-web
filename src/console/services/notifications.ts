import {
  DELIVERY_STATUSES, NOTIFY_CHANNELS, NOTIFY_KINDS, NOTIFY_MODES, NOTIFY_STEPS, NOTIFY_TARGETS, STAFF_MODES,
  type Deliveries, type Delivery, type NotifyKind, type OrgDelivery, type OrgDeliveryPage, type NotifyPrefs, type NotifyRule, type NotifyStep, type NotifyTarget,
} from "../types/notify";
import { passesQuietHours } from "../lib/notifyModel";
import { done, hasOnly, isRow, num, oneOf, run, str, strict, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/**
 * Notifications (`20270120000005_org_notifications.sql`). Rules are read from the table under row security (every
 * console role) and written as a whole set by one function; preferences and deliveries are the caller's own and go
 * through functions only. A rule with a kind, target, channel or mode the console does not know is a failure, and so
 * is a function answer with an unknown field (a table row carries only the columns that were asked for).
 */
const RULE_COLUMNS = "kind, step, targets, channel, mode, after_minutes, daily_at, ignores_quiet_hours";
const PREF_KEYS = ["email_kinds", "quiet_from", "quiet_to", "staff_mode", "locked_kinds", "timezone"] as const;
const DELIVERY_KEYS = ["id", "kind", "alert_id", "alert_count", "step", "channel", "status", "sent_at"] as const;
/** A `time` column arrives as `HH:MM:SS`, a function answer as `HH:MM`. */
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const clock = (value: unknown): string | null | undefined => (value === null || value === undefined ? null : typeof value === "string" && CLOCK.test(value) ? value.slice(0, 5) : undefined);
const step = (value: unknown): NotifyStep | null => NOTIFY_STEPS.find((item) => item === value) ?? null;
function every<T extends string>(allowed: readonly T[], value: unknown): T[] | null {
  if (!Array.isArray(value)) return null;
  const known = value.flatMap((item) => oneOf(allowed, item) ?? []);
  return known.length === value.length ? known : null;
}

export function parseRule(r: Row): NotifyRule | null {
  const kind = oneOf(NOTIFY_KINDS, r.kind);
  const channel = oneOf(NOTIFY_CHANNELS, r.channel);
  const mode = oneOf(NOTIFY_MODES, r.mode);
  const ruleStep = step(r.step);
  const targets = every<NotifyTarget>(NOTIFY_TARGETS, r.targets);
  const afterMinutes = num(r.after_minutes);
  const dailyAt = clock(r.daily_at);
  if (!kind || !channel || !mode || !ruleStep || !targets || targets.length === 0 || afterMinutes === null || dailyAt === undefined || typeof r.ignores_quiet_hours !== "boolean") return null;
  return { kind, channel, mode, targets, afterMinutes, dailyAt, step: ruleStep, ignoresQuietHours: r.ignores_quiet_hours };
}

export function parseNotifyPrefs(data: unknown): NotifyPrefs | null {
  if (!isRow(data) || !hasOnly(data, PREF_KEYS)) return null;
  const emailKinds = every<NotifyKind>(NOTIFY_KINDS, data.email_kinds);
  const lockedKinds = every<NotifyKind>(NOTIFY_KINDS, data.locked_kinds);
  const quietFrom = clock(data.quiet_from);
  const quietTo = clock(data.quiet_to);
  const staffMode = oneOf(STAFF_MODES, data.staff_mode);
  const timeZone = str(data.timezone);
  if (!emailKinds || !lockedKinds || quietFrom === undefined || quietTo === undefined || !staffMode || !timeZone) return null;
  return { emailKinds, lockedKinds, quietFrom, quietTo, staffMode, timeZone };
}

/** The fields of a delivery, whatever else the row carries. */
function readDelivery(r: Row): Delivery | null {
  const id = str(r.id);
  const kind = oneOf(NOTIFY_KINDS, r.kind);
  const channel = oneOf(NOTIFY_CHANNELS, r.channel);
  const status = oneOf(DELIVERY_STATUSES, r.status);
  const deliveryStep = step(r.step);
  const alertCount = num(r.alert_count);
  const sentAt = str(r.sent_at);
  if (!id || !kind || !channel || !status || !deliveryStep || alertCount === null || !sentAt || Number.isNaN(Date.parse(sentAt))) return null;
  return { id, kind, channel, status, alertCount, sentAt, step: deliveryStep, alertId: str(r.alert_id) };
}

const parseDelivery = (r: Row): Delivery | null => (hasOnly(r, DELIVERY_KEYS) ? readDelivery(r) : null);

export function parseDeliveries(data: unknown): Deliveries | null {
  if (!isRow(data) || !hasOnly(data, ["unread", "rows"])) return null;
  const unread = num(data.unread);
  const rows = strict(data.rows, parseDelivery);
  return unread === null || !rows ? null : { unread, rows };
}

/** The rule as `org_save_notify_rules` reads it. An SOS rule never goes out with `ignores_quiet_hours` false. */
const toServer = (rule: NotifyRule) => ({
  kind: rule.kind, step: rule.step, channel: rule.channel, targets: [...rule.targets], mode: rule.mode,
  after_minutes: rule.afterMinutes, daily_at: rule.dailyAt, ignores_quiet_hours: passesQuietHours(rule),
});

export const fetchNotifyRules = (orgId: string): Promise<OrgResult<NotifyRule[]>> =>
  run(() => getSupabase().from("org_notification_rules").select(RULE_COLUMNS).eq("org_id", orgId), (data) => strict(data, parseRule));

/** The whole set in one call: what is not in the list is deleted. Owner and manager. */
export const saveNotifyRules = (orgId: string, rules: readonly NotifyRule[]): Promise<OrgResult<true>> =>
  run(() => getSupabase().rpc("org_save_notify_rules", { p_org_id: orgId, p_rules: rules.map(toServer) }), done);

export const fetchMyNotifyPrefs = (orgId: string): Promise<OrgResult<NotifyPrefs>> => run(() => getSupabase().rpc("org_get_my_notify_prefs", { p_org_id: orgId }), parseNotifyPrefs);

/** Both quiet hours or neither. A locked kind left out is refused by the server (KIND_LOCKED). */
export const saveMyNotifyPrefs = (orgId: string, emailKinds: readonly NotifyKind[], quietFrom: string | null, quietTo: string | null): Promise<OrgResult<true>> =>
  run(() => getSupabase().rpc("org_save_my_notify_prefs", { p_org_id: orgId, p_email_kinds: [...emailKinds], p_quiet_from: quietFrom, p_quiet_to: quietTo }), done);

/** What was sent to the caller in the last 7 days (50 at most), newest first. */
export const fetchMyDeliveries = (orgId: string): Promise<OrgResult<Deliveries>> => run(() => getSupabase().rpc("console_my_deliveries", { p_org_id: orgId }), parseDeliveries);

export const markDeliveriesSeen = (orgId: string): Promise<OrgResult<true>> => run(() => getSupabase().rpc("org_mark_deliveries_seen", { p_org_id: orgId }), done);

export const DELIVERY_PAGE = 50;
const ORG_DELIVERY_COLUMNS = "id, kind, alert_id, alert_count, step, user_id, channel, status, sent_at";

function parseOrgDelivery(r: Row): OrgDelivery | null {
  const delivery = readDelivery(r);
  const userId = str(r.user_id);
  return delivery && userId ? { ...delivery, userId } : null;
}

/**
 * "All deliveries" of the organisation, newest first, one page of 50 from `from`. Read from the table: row security
 * shows it to owner and manager only. Rows written in one run share a time, so the page is counted, not keyed by time.
 */
export const fetchOrgDeliveriesPage = (orgId: string, from: number): Promise<OrgResult<OrgDeliveryPage>> =>
  run(
    () => getSupabase().from("org_alert_deliveries").select(ORG_DELIVERY_COLUMNS).eq("org_id", orgId).order("sent_at", { ascending: false }).order("id").range(from, from + DELIVERY_PAGE - 1),
    (data) => {
      const rows = strict(data, parseOrgDelivery);
      return rows ? { rows, nextFrom: rows.length === DELIVERY_PAGE ? from + DELIVERY_PAGE : null } : null;
    },
  );
