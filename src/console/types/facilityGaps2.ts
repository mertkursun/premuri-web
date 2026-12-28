import type { ResidentStatus } from "./facility";

/** Shapes of gaps plan 2 (`apps/premuri/docs/CARE-HOME-API.md` §12): visitors, incidents, care plan and care day, family summary, unit chart. */

/* ---- §12.2 Visitor log ---- */
export interface VisitorEntry {
  id: string;
  orgPatientId: string;
  residentName: string;
  unitId: string | null;
  unitName: string | null;
  roomName: string | null;
  visitorName: string;
  relation: string | null;
  checkedInAt: string;
  checkedOutAt: string | null;
  /** Closed by the retention run after 24 hours: no exit time. */
  isAutoClosed: boolean;
  isOpen: boolean;
  /** §13.9: recorded on the console or on the phone of the staff on duty; absent on a server before the visitor desk. */
  source: VisitorSource | null;
  recordedByName: string | null;
}
export const VISITOR_SOURCES = ["console", "mobile"] as const;
export type VisitorSource = (typeof VISITOR_SOURCES)[number];
export interface VisitorList { day: string | null; today: string; timeZone: string; isTruncated: boolean; items: VisitorEntry[] }
export interface VisitorQuery { day: string | null; unitId: string | null; isOpenOnly: boolean }
export interface VisitorInput { contactId: string | null; visitorName: string | null; relation: string | null }
export const VISITOR_DAY_REACH = 31;
export const VISITOR_NAME_MAX = 80;
export const VISITOR_RELATION_MAX = 40;

/* ---- §12.3 Incidents ---- */
export const INCIDENT_KINDS = ["fall", "injury", "missing", "medication_error", "other"] as const;
export type IncidentKind = (typeof INCIDENT_KINDS)[number];
export const INCIDENT_SEVERITIES = ["minor", "moderate", "severe"] as const;
export type IncidentSeverity = (typeof INCIDENT_SEVERITIES)[number];
export const INCIDENT_PLACES = ["room", "corridor", "bathroom", "dining", "garden", "outside", "other"] as const;
export type IncidentPlace = (typeof INCIDENT_PLACES)[number];
export const INCIDENT_NOTIFIED = ["family", "doctor", "ambulance", "manager", "police"] as const;
export type IncidentNotified = (typeof INCIDENT_NOTIFIED)[number];
export const INCIDENT_STATUSES = ["open", "closed"] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];
export const INCIDENT_SOURCES = ["mobile", "console"] as const;
export type IncidentSource = (typeof INCIDENT_SOURCES)[number];
export const INCIDENT_UPDATE_KINDS = ["note", "notified", "closed", "status_missing", "family_requested", "family_sent", "family_failed", "family_skipped"] as const;
export type IncidentUpdateKind = (typeof INCIDENT_UPDATE_KINDS)[number];

export const INCIDENT_LIMITS = { description: 1000, actionTaken: 500, placeNote: 80, note: 500, rangeDays: 92, backDays: 7, pageSize: 100 } as const;

export interface IncidentRow {
  id: string;
  occurredAt: string;
  kind: IncidentKind;
  severity: IncidentSeverity;
  status: IncidentStatus;
  unitId: string | null;
  unitName: string | null;
  orgPatientId: string;
  residentName: string;
  placeCode: IncidentPlace;
  notified: IncidentNotified[];
  reporterName: string | null;
  source: IncidentSource;
  updateCount: number;
}
export interface IncidentPage { from: string; to: string; timeZone: string; items: IncidentRow[]; nextCursor: string | null }
export interface IncidentQuery { from: string; to: string; unitId: string | null; kind: IncidentKind | null; status: IncidentStatus | null }
export interface IncidentUpdate { id: string; kind: IncidentUpdateKind; body: string | null; notified: IncidentNotified[]; actorName: string | null; createdAt: string }
export interface IncidentDetail extends Omit<IncidentRow, "updateCount"> {
  placeNote: string | null;
  description: string;
  actionTaken: string | null;
  createdAt: string;
  closedAt: string | null;
  closedByName: string | null;
  canClose: boolean;
  updates: IncidentUpdate[];
}
export interface IncidentInput {
  kind: IncidentKind;
  severity: IncidentSeverity;
  occurredAt: string;
  placeCode: IncidentPlace;
  placeNote: string | null;
  description: string;
  actionTaken: string | null;
  notified: readonly IncidentNotified[];
}
export interface IncidentReportUnit { unitId: string | null; unitName: string | null }
export interface IncidentReportCell { kind: IncidentKind; unitId: string | null; count: number; severeCount: number }
export interface IncidentReportRow extends IncidentRow { placeNote: string | null; actionTaken: string | null }
export interface IncidentReport { month: string; timeZone: string; generatedAt: string; isTruncated: boolean; units: IncidentReportUnit[]; table: IncidentReportCell[]; rows: IncidentReportRow[] }

/* ---- §12.4 Care plan and daily care ---- */
export const CARE_CATEGORIES = ["nutrition", "hygiene", "mobilization", "fluid"] as const;
export type CareCategory = (typeof CARE_CATEGORIES)[number];
export const CARE_OUTCOMES = ["done", "partial", "refused", "not_done"] as const;
export type CareOutcome = (typeof CARE_OUTCOMES)[number];
export const CARE_MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type CareMeal = (typeof CARE_MEALS)[number];
export const CARE_LIMITS = { title: 80, note: 200, timesMin: 1, timesMax: 12, mlMin: 100, mlMax: 5000, activeItems: 20, dayReach: 31 } as const;

export interface CareCounts { planned: number; done: number; partial: number; refused: number; notDone: number; totalMl: number | null; targetMl: number | null }
export interface CareLog {
  id: string;
  category: CareCategory;
  planItemId: string | null;
  title: string | null;
  outcome: CareOutcome;
  meal: CareMeal | null;
  amountMl: number | null;
  note: string | null;
  recordedAt: string;
  recorderName: string | null;
  isVoided: boolean;
}
export interface CareResident {
  orgPatientId: string;
  displayName: string;
  roomName: string | null;
  bedLabel: string | null;
  status: ResidentStatus;
  unitId: string;
  unitName: string | null;
  categories: Record<CareCategory, CareCounts>;
  logs: CareLog[];
}
export interface CareDay { day: string; today: string; timeZone: string; residents: CareResident[] }
export interface CarePlanItem { id: string; category: CareCategory; title: string; timesPerDay: number; targetMl: number | null; note: string | null; isActive: boolean; archivedAt: string | null }
export interface CarePlan { orgPatientId: string; canEdit: boolean; items: CarePlanItem[] }
export interface CarePlanInput { category: CareCategory; title: string; timesPerDay: number; targetMl: number | null; note: string | null }

/* ---- §12.5 Family summary ---- */
export interface FamilySummarySettings { isEnabled: boolean; time: string }
export const FAMILY_SUMMARY_HOURS = { min: "12:00", max: "22:00" } as const;

/* ---- §12.6 Unit chart of one day ---- */
export const UNIT_MAR_STATES = ["given", "declined", "not_available", "withheld", "absent", "postponed", "missed", "pending", "not_expected"] as const;
export type UnitMarState = (typeof UNIT_MAR_STATES)[number];
export interface UnitMarSlot { doseTime: string; state: UnitMarState; givenAt: string | null; givenByName: string | null; reasonCode: string | null }
export interface UnitMarPrn { givenAt: string; givenByName: string | null }
export interface UnitMarMedication { medicationId: string; name: string; dosage: string | null; route: string | null; isPrn: boolean; isControlled: boolean; slots: UnitMarSlot[]; prn: UnitMarPrn[] }
export interface UnitMarResident { orgPatientId: string; displayName: string; roomName: string | null; bedLabel: string | null; status: ResidentStatus; medications: UnitMarMedication[] }
export interface UnitMar { unitId: string; unitName: string; day: string; today: string; timeZone: string; roundTimes: string[]; isTruncated: boolean; residents: UnitMarResident[] }
export type UnitMarFormat = "view" | "pdf";
export const UNIT_MAR_DAY_REACH = 31;
