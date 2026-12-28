/** Home-care shapes of gaps plan 2 (`apps/premuri/docs/CARE-HOME-API.md` §12.8–§12.10): visit tasks, service statement, day route. */

/* ---- §12.8 Visit tasks ---- */
export interface VisitTask { id: string; title: string; sort: number; isActive: boolean }
export const VISIT_TASK_TITLE_MAX = 80;
export const VISIT_TASK_SORT_MAX = 99;
export const TASK_STATUSES = ["done", "skipped"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const TASK_SKIP_REASONS = ["refused", "not_needed", "no_time", "other"] as const;
export type TaskSkipReason = (typeof TASK_SKIP_REASONS)[number];
export interface VisitTaskMark { templateId: string; title: string; status: TaskStatus; skipReason: TaskSkipReason | null; markedAt: string | null }
export interface VisitTaskMarks { visitId: string; items: VisitTaskMark[]; unmarked: { templateId: string; title: string }[] }

/* ---- §12.9 Monthly service statement ---- */
export const STATEMENT_VISIT_STATUSES = ["completed", "auto_closed"] as const;
export type StatementVisitStatus = (typeof STATEMENT_VISIT_STATUSES)[number];
export interface StatementVisit { visitId: string; day: string; checkInAt: string; checkOutAt: string | null; minutes: number; caregiverName: string | null; status: StatementVisitStatus; isCorrected: boolean }
export interface StatementRow { orgPatientId: string; groupId: string | null; patientName: string; externalRef: string | null; visitCount: number; visitMinutes: number; autoClosedCount: number; correctedCount: number; visits: StatementVisit[] }
export interface StatementTotals { patients: number; visitCount: number; visitMinutes: number; autoClosedCount: number }
export interface ServiceStatement { month: string; timeZone: string; generatedAt: string; isTruncated: boolean; totals: StatementTotals; rows: StatementRow[] }

/* ---- §12.10 Day route ---- */
export const KM_BANDS = ["lt1", "1_3", "3_5", "5_10", "10_20", "gt20"] as const;
export type KmBand = (typeof KM_BANDS)[number];
export interface RouteLeg { kmBand: KmBand | null; gapMinutes: number | null; isTight: boolean }
export interface RouteStop { shiftId: string; groupId: string | null; patientName: string; areaLabel: string | null; startsAt: string; endsAt: string; hasGeo: boolean; leg: RouteLeg | null }
export interface RouteCarer { userId: string; name: string | null; stops: RouteStop[] }
export interface DayRoute { day: string; timeZone: string; caregivers: RouteCarer[] }
export const DAY_ROUTE_REACH = 31;
