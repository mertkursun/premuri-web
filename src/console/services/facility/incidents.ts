import {
  INCIDENT_KINDS, INCIDENT_NOTIFIED, INCIDENT_PLACES, INCIDENT_SEVERITIES, INCIDENT_SOURCES, INCIDENT_STATUSES, INCIDENT_UPDATE_KINDS, INCIDENT_LIMITS,
  type IncidentDetail, type IncidentInput, type IncidentNotified, type IncidentPage, type IncidentQuery, type IncidentReport, type IncidentReportCell, type IncidentReportRow, type IncidentReportUnit, type IncidentRow, type IncidentUpdate,
} from "../../types/facilityGaps2";
import { isRow, num, oneOf, str, strict, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import type { ReportFormat } from "../reports";
import { getSupabase } from "../supabase";
import { anything, idOf, runFacilityMed } from "./call";

/** Incidents of a facility (CARE-HOME-API §12.3). An incident is never edited: updates are added and it is closed. */
const notifiedOf = (value: unknown): IncidentNotified[] => (Array.isArray(value) ? value.flatMap((item) => oneOf(INCIDENT_NOTIFIED, item) ?? []) : []);

export function parseIncident(r: Row): IncidentRow | null {
  const id = str(r.id);
  const occurredAt = str(r.occurred_at);
  const kind = oneOf(INCIDENT_KINDS, r.kind);
  const severity = oneOf(INCIDENT_SEVERITIES, r.severity);
  const status = oneOf(INCIDENT_STATUSES, r.status);
  const orgPatientId = str(r.org_patient_id);
  const residentName = str(r.resident_name);
  const placeCode = oneOf(INCIDENT_PLACES, r.place_code);
  if (!id || !occurredAt || !kind || !severity || !status || !orgPatientId || !residentName || !placeCode) return null;
  return {
    id, occurredAt, kind, severity, status, orgPatientId, residentName, placeCode,
    unitId: str(r.unit_id), unitName: str(r.unit_name), notified: notifiedOf(r.notified), reporterName: str(r.reporter_name),
    source: oneOf(INCIDENT_SOURCES, r.source) ?? "console", updateCount: num(r.update_count) ?? 0,
  };
}

function parsePage(data: unknown): IncidentPage | null {
  if (!isRow(data)) return null;
  const from = str(data.from);
  const to = str(data.to);
  const items = strict(data.items, parseIncident);
  return from && to && items ? { from, to, timeZone: str(data.timezone) ?? "UTC", items, nextCursor: str(data.next_cursor) } : null;
}

/** Newest first; `cursor` is the `nextCursor` of the page before. One audit row per call. */
export const fetchIncidents = (facilityId: string, query: IncidentQuery, cursor: string | null): Promise<OrgResult<IncidentPage>> =>
  runFacilityMed(
    () => getSupabase().rpc("org_facility_incidents", { p_facility_id: facilityId, p_from: query.from, p_to: query.to, p_unit_id: query.unitId, p_kind: query.kind, p_status: query.status, p_limit: INCIDENT_LIMITS.pageSize, p_cursor: cursor }),
    parsePage,
  );

function parseUpdate(r: Row): IncidentUpdate | null {
  const id = str(r.id);
  const kind = oneOf(INCIDENT_UPDATE_KINDS, r.kind);
  const createdAt = str(r.created_at);
  return id && kind && createdAt ? { id, kind, createdAt, body: str(r.body), notified: notifiedOf(r.notified), actorName: str(r.actor_name) } : null;
}

export function parseIncidentDetail(data: unknown): IncidentDetail | null {
  if (!isRow(data)) return null;
  const base = parseIncident({ ...data, update_count: 0 });
  const description = str(data.description);
  const createdAt = str(data.created_at);
  const updates = strict(data.updates, parseUpdate);
  if (!base || !description || !createdAt || !updates) return null;
  const { updateCount: _count, ...row } = base;
  return { ...row, description, createdAt, updates, placeNote: str(data.place_note), actionTaken: str(data.action_taken), closedAt: str(data.closed_at), closedByName: str(data.closed_by_name), canClose: data.can_close === true };
}

/** The whole incident with its description; one `view_group` audit row per call. */
export const fetchIncidentDetail = (incidentId: string): Promise<OrgResult<IncidentDetail>> =>
  runFacilityMed(() => getSupabase().rpc("org_incident_detail", { p_incident_id: incidentId }), parseIncidentDetail);

/** Only the keys the server knows; an empty optional field is left out, never sent as an empty text. */
export const incidentPayload = (input: IncidentInput): Record<string, unknown> => ({
  kind: input.kind, severity: input.severity, occurred_at: input.occurredAt, place_code: input.placeCode, description: input.description,
  ...(input.placeNote ? { place_note: input.placeNote } : {}),
  ...(input.actionTaken ? { action_taken: input.actionTaken } : {}),
  ...(input.notified.length > 0 ? { notified: [...input.notified] } : {}),
});

export const saveIncident = (orgPatientId: string, input: IncidentInput): Promise<OrgResult<string>> =>
  runFacilityMed(() => getSupabase().rpc("org_incident_save", { p_org_patient_id: orgPatientId, p_incident: incidentPayload(input) }), idOf("id"));

/** A note and / or more people told; what is told is added to the list, nothing is removed. */
export const addIncidentUpdate = (incidentId: string, body: string | null, notified: readonly IncidentNotified[]): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("org_incident_add_update", { p_incident_id: incidentId, p_body: body, p_notified: notified.length > 0 ? [...notified] : null }), anything);

/** Owner and manager; the closing note is required. */
export const closeIncident = (incidentId: string, note: string): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("org_incident_close", { p_incident_id: incidentId, p_note: note }), anything);

const parseReportUnit = (r: Row): IncidentReportUnit | null => ({ unitId: str(r.unit_id), unitName: str(r.unit_name) });
function parseReportCell(r: Row): IncidentReportCell | null {
  const kind = oneOf(INCIDENT_KINDS, r.kind);
  const count = num(r.count);
  const severeCount = num(r.severe_count);
  /* A missing count would be a wrong report: such a cell is refused, never read as zero. */
  return kind && count !== null && severeCount !== null ? { kind, unitId: str(r.unit_id), count, severeCount } : null;
}
function parseReportRow(r: Row): IncidentReportRow | null {
  const base = parseIncident(r);
  return base && num(r.update_count) !== null ? { ...base, placeNote: str(r.place_note), actionTaken: str(r.action_taken) } : null;
}
export function parseIncidentReport(data: unknown): IncidentReport | null {
  if (!isRow(data)) return null;
  const month = str(data.month);
  const generatedAt = str(data.generated_at);
  const units = strict(data.units, parseReportUnit);
  const table = strict(data.table, parseReportCell);
  const rows = strict(data.rows, parseReportRow);
  return month && generatedAt && units && table && rows ? { month, generatedAt, units, table, rows, timeZone: str(data.timezone) ?? "UTC", isTruncated: data.is_truncated === true } : null;
}

/** Every call writes one `export_pdf` / `export_csv` audit row: from a click only, never from a query. The description is not in it. */
export const fetchIncidentReport = (facilityId: string, month: string, format: ReportFormat): Promise<OrgResult<IncidentReport>> =>
  runFacilityMed(() => getSupabase().rpc("org_facility_incident_report", { p_facility_id: facilityId, p_month: month, p_format: format }), parseIncidentReport);
