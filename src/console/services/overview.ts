import { CONSENT_STATUSES, PATIENT_STATUSES, type GroupOverviewRow } from "../types/org";
import { hasOnly, isRow, list, num, oneOf, run, str, strict, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/** The RPC's own ceiling; each page writes one `view_dashboard` audit row. */
export const OVERVIEW_PAGE = 500;
export const OVERVIEW_MAX_PAGES = 4;

export interface GroupOverview {
  rows: GroupOverviewRow[];
  /** True when the organization has more groups than the console reads. */
  isCapped: boolean;
}

export function parseOverviewRow(r: Row): GroupOverviewRow | null {
  const groupId = str(r.group_id);
  const orgPatientId = str(r.org_patient_id);
  const patientDisplayName = str(r.patient_display_name);
  const patientStatus = oneOf(PATIENT_STATUSES, r.patient_status);
  if (!groupId || !orgPatientId || !patientDisplayName || !patientStatus) return null;
  return {
    groupId,
    orgPatientId,
    patientDisplayName,
    patientStatus,
    externalRef: str(r.external_ref),
    consentStatus: oneOf(CONSENT_STATUSES, r.consent_status),
    hasAccess: r.has_access === true,
    priority: num(r.priority) ?? 0,
    dosesPlanned: num(r.doses_planned),
    dosesGiven: num(r.doses_given),
    dosesDeclined: num(r.doses_declined),
    dosesLate: num(r.doses_late),
    lastCheckinAt: str(r.last_checkin_at),
    hasOpenSos: r.has_open_sos === true,
    hasActiveEscalation: r.has_active_escalation === true,
    lowStockCount: num(r.low_stock_count) ?? 0,
    openVisitCaregiver: str(r.open_visit_caregiver),
    nextShiftAt: str(r.next_shift_at),
    oldestEventAt: str(r.oldest_event_at),
  };
}

/** Every group of the organization in the server's priority order. A row that moves between two pages is kept once. */
export async function fetchGroupOverview(orgId: string): Promise<OrgResult<GroupOverview>> {
  const byGroup = new Map<string, GroupOverviewRow>();
  for (let page = 0; page < OVERVIEW_MAX_PAGES; page += 1) {
    const result = await run(
      () => getSupabase().rpc("console_group_overview", { p_org_id: orgId, p_limit: OVERVIEW_PAGE, p_offset: page * OVERVIEW_PAGE }),
      (data) => (Array.isArray(data) ? { size: data.length, rows: list(data, parseOverviewRow) } : null),
    );
    if (!result.ok) return result;
    result.data.rows.forEach((row) => byGroup.set(row.groupId, byGroup.get(row.groupId) ?? row));
    if (result.data.size < OVERVIEW_PAGE) return { ok: true, data: { rows: [...byGroup.values()], isCapped: false } };
  }
  return { ok: true, data: { rows: [...byGroup.values()], isCapped: true } };
}

/**
 * The paged read (`console_group_overview_page`, `20270120000011_console_paging.sql`): the columns of the old overview
 * plus `next_cursor`, the same on every row of a page and null on the last page. Each request writes one
 * `view_dashboard` audit row, whatever its size.
 */
export const OVERVIEW_PAGE_SIZE = 100;
/** The server's ceiling for one request. */
export const OVERVIEW_REQUEST_MAX = 500;
export const OVERVIEW_SEARCH_MAX = 80;
export const OVERVIEW_AREA_MAX = 40;
export const OVERVIEW_STATUSES = ["pending_consent", "active"] as const;
export type OverviewStatus = (typeof OVERVIEW_STATUSES)[number];

/** What the server filters on; null and "" mean no filter. */
export interface OverviewQuery { teamId: string | null; area: string | null; status: OverviewStatus | null; search: string }
/** The server's own cursor: handed back as it came, never read or built here. */
export type OverviewCursor = Readonly<Row>;
export interface OverviewPage { rows: GroupOverviewRow[]; nextCursor: OverviewCursor | null }

const PAGE_KEYS = [
  "group_id", "org_patient_id", "patient_display_name", "external_ref", "patient_status", "consent_status", "has_access", "priority",
  "doses_planned", "doses_given", "doses_declined", "doses_late", "last_checkin_at", "has_open_sos", "has_active_escalation",
  "low_stock_count", "open_visit_caregiver", "next_shift_at", "oldest_event_at", "next_cursor",
] as const;

const isCursor = (value: unknown): value is OverviewCursor | null => value === null || isRow(value);

/** A page with an unknown field, a row that does not fit or a cursor of another shape is refused as a whole. */
export function parseOverviewPage(data: unknown): OverviewPage | null {
  const rows = strict(data, (row) => (hasOnly(row, PAGE_KEYS) && "next_cursor" in row && isCursor(row.next_cursor) ? parseOverviewRow(row) : null));
  if (!rows || !Array.isArray(data)) return null;
  const first: unknown = data[0];
  const cursor = isRow(first) ? first.next_cursor : null;
  return { rows, nextCursor: isCursor(cursor) ? cursor : null };
}

export const fetchOverviewPage = (orgId: string, query: OverviewQuery, cursor: OverviewCursor | null, limit: number = OVERVIEW_PAGE_SIZE): Promise<OrgResult<OverviewPage>> =>
  run(
    () =>
      getSupabase().rpc("console_group_overview_page", {
        p_org_id: orgId,
        p_limit: limit,
        p_cursor: cursor,
        p_team_id: query.teamId,
        p_area: query.area,
        p_status: query.status,
        p_search: query.search === "" ? null : query.search,
      }),
    parseOverviewPage,
  );

/** The pages one after the other as one list; a group that moved between two pages is kept once, where it was first seen. */
export function joinPages(before: readonly GroupOverviewRow[], page: readonly GroupOverviewRow[]): GroupOverviewRow[] {
  const seen = new Set(before.map((row) => row.groupId));
  return [...before, ...page.filter((row) => !seen.has(row.groupId))];
}

/**
 * The first `size` rows again, in as few requests as the server allows (one up to 500 rows): a refresh of a list that
 * was loaded page by page costs no more audit rows than the old unpaged read did.
 */
export async function fetchOverviewWindow(orgId: string, query: OverviewQuery, size: number): Promise<OrgResult<OverviewPage>> {
  let rows: GroupOverviewRow[] = [];
  let cursor: OverviewCursor | null = null;
  let left = Math.max(size, OVERVIEW_PAGE_SIZE);
  while (left > 0) {
    const limit = Math.min(left, OVERVIEW_REQUEST_MAX);
    const result = await fetchOverviewPage(orgId, query, cursor, limit);
    if (!result.ok) return result;
    rows = joinPages(rows, result.data.rows);
    cursor = result.data.nextCursor;
    left -= limit;
    if (cursor === null) break;
  }
  return { ok: true, data: { rows, nextCursor: cursor } };
}
