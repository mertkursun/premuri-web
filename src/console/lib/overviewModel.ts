import { isFacilityAlertKind, type GroupOverviewRow, type OrgAlert, type OrgAlertKind } from "../types/org";

/** Pure rules of the organization panel (DESIGN-CONSOLE §8.4). */
export const OVERVIEW_FILTERS = ["sos", "checkin", "visit", "dose", "stock", "consent", "ok"] as const;
export type OverviewKind = (typeof OVERVIEW_FILTERS)[number];
export type OverviewFilter = OverviewKind | "problems";
const PROBLEMS: readonly OverviewKind[] = ["sos", "checkin", "visit", "dose", "stock"];
const MISSED_VISIT_PRIORITY = 60;

const ALERT_TO_KIND: Record<OrgAlertKind, OverviewKind> = {
  sos: "sos", checkin_missed: "checkin", visit_missed: "visit", dose_late: "dose", stock_low: "stock",
  /* Care home kinds borrow the colour and icon of the nearest home care kind; their words are their own (below). */
  duty_missed: "visit", access_exception: "visit", round_late: "dose", care_gap: "dose", witness_expired: "dose", witness_declined: "dose",
  return_overdue: "checkin", incident_open: "checkin", care_plan_due: "stock", incident_family_pending: "stock", count_mismatch: "stock",
};
export const kindOfAlert = (kind: OrgAlertKind): OverviewKind => ALERT_TO_KIND[kind];
/** The words of an alert kind: the chip text and the short name. A home care kind answers exactly what it always did. */
export const alertChipKey = (kind: OrgAlertKind): string => (isFacilityAlertKind(kind) ? `alerts.kind.${kind}` : `priority.${ALERT_TO_KIND[kind]}`);
export const alertNameKey = (kind: OrgAlertKind): string => (isFacilityAlertKind(kind) ? `alerts.kind.${kind}` : `overview.kpi.${ALERT_TO_KIND[kind]}`);

export interface PanelRow extends GroupOverviewRow {
  /** Everything that applies to the group; the first one is the chip. */
  kinds: OverviewKind[];
  /** The alert "I'm on it" acts on: an open SOS, missed check-in or missed visit. */
  actionAlertId: string | null;
  /** What the "last event" cell names; null when no alert is live. */
  lastAlert: { kind: OrgAlertKind; at: string } | null;
}

export const isConsentPending = (row: GroupOverviewRow): boolean => row.patientStatus === "pending_consent" || row.consentStatus !== "granted";

/** The overview has no flag for a missed visit below a higher priority, so the live alert list fills that in. */
function kindsOf(row: GroupOverviewRow, alerts: readonly OrgAlert[]): OverviewKind[] {
  if (isConsentPending(row)) return ["consent"];
  const applies: Record<OverviewKind, boolean> = {
    sos: row.hasOpenSos,
    checkin: row.hasActiveEscalation,
    visit: row.priority === MISSED_VISIT_PRIORITY || alerts.some((alert) => alert.kind === "visit_missed"),
    dose: (row.dosesLate ?? 0) > 0,
    stock: row.lowStockCount > 0,
    consent: false,
    ok: false,
  };
  const found = PROBLEMS.filter((kind) => applies[kind]);
  return found.length > 0 ? found : ["ok"];
}

const ACTION_KINDS: readonly OrgAlertKind[] = ["sos", "checkin_missed", "visit_missed"];

function groupAlerts(alerts: readonly OrgAlert[]): ReadonlyMap<string, OrgAlert[]> {
  const groups = new Map<string, OrgAlert[]>();
  alerts.forEach((alert) => {
    if (alert.groupId) groups.set(alert.groupId, [...(groups.get(alert.groupId) ?? []), alert]);
  });
  return groups;
}

export function toPanelRows(rows: readonly GroupOverviewRow[], liveAlerts: readonly OrgAlert[]): PanelRow[] {
  const byGroup = groupAlerts(liveAlerts);
  return rows.map((row) => {
    const alerts = byGroup.get(row.groupId) ?? [];
    const latest = [...alerts].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))[0];
    const action = ACTION_KINDS.flatMap((kind) => alerts.filter((alert) => alert.kind === kind && alert.status === "open"))[0];
    return {
      ...row,
      kinds: kindsOf(row, alerts),
      actionAlertId: action?.id ?? null,
      lastAlert: latest ? { kind: latest.kind, at: latest.occurredAt } : null,
    };
  });
}

export const countKinds = (rows: readonly PanelRow[]): Record<OverviewKind, number> =>
  Object.fromEntries(OVERVIEW_FILTERS.map((kind) => [kind, rows.filter((row) => row.kinds.includes(kind)).length])) as Record<OverviewKind, number>;

const hasProblem = (row: PanelRow): boolean => row.kinds.some((kind) => PROBLEMS.includes(kind));
export const countProblems = (rows: readonly PanelRow[]): number => rows.filter(hasProblem).length;

export function filterRows(rows: readonly PanelRow[], filter: OverviewFilter | null): PanelRow[] {
  if (filter === null) return [...rows];
  return rows.filter((row) => (filter === "problems" ? hasProblem(row) : row.kinds.includes(filter)));
}

/** The `?f=` parameter; anything unknown means "no filter". */
export const parseFilter = (raw: string | null): OverviewFilter | null => (raw === "problems" ? raw : (OVERVIEW_FILTERS.find((kind) => kind === raw) ?? null));

export type OverviewSort = "patient" | "visit" | "event";
export interface SortState<T extends string> { id: T; direction: "ascending" | "descending" }

/** `null` keeps the server's priority order. Rows without a value go last in both directions. */
export function sortRows(rows: readonly PanelRow[], sort: SortState<OverviewSort> | null): PanelRow[] {
  if (!sort) return [...rows];
  const value = (row: PanelRow): string | null => {
    if (sort.id === "patient") return row.patientDisplayName;
    if (sort.id === "visit") return row.openVisitCaregiver;
    return row.lastAlert?.at ?? row.oldestEventAt;
  };
  const sign = sort.direction === "ascending" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const left = value(a);
    const right = value(b);
    if (left === null || right === null) return Number(left === null) - Number(right === null);
    return sign * left.localeCompare(right, "tr");
  });
}

/** Header click: ascending → descending → back to the priority order. */
export function nextSort<T extends string>(current: SortState<T> | null, id: T): SortState<T> | null {
  if (current?.id !== id) return { id, direction: "ascending" };
  return current.direction === "ascending" ? { id, direction: "descending" } : null;
}
