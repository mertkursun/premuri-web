import { CARE_CATEGORIES, CARE_LIMITS, INCIDENT_KINDS, INCIDENT_LIMITS, VISITOR_NAME_MAX, VISITOR_RELATION_MAX, type CareCategory, type CareCounts, type CarePlanInput, type CareResident, type IncidentInput, type IncidentKind, type IncidentReport, type IncidentReportRow, type UnitMarResident, type VisitorInput } from "../../types/facilityGaps2";
import type { CsvCell } from "../csv";
import { addDays } from "../format";

/** Pure rules of the gaps-plan-2 screens (CARE-HOME-API §12). */

/* ---- Return from leave ---- */
const HOUR_MS = 3_600_000;
export const RETURN_MAX_DAYS = 180;
/** The server opens the `return_overdue` alert two hours after the expected moment; the list uses the same line. */
export const RETURN_LATE_AFTER_MS = 2 * HOUR_MS;
export const isReturnLate = (expectedAt: string, now: Date): boolean => now.getTime() > Date.parse(expectedAt) + RETURN_LATE_AFTER_MS;
export type ReturnProblem = "past" | "tooFar";
/** `value` is what a `datetime-local` field holds, read on this computer's clock. Empty is allowed: the date is optional. */
export function returnProblem(value: string, now: Date): ReturnProblem | null {
  if (value === "") return null;
  const at = new Date(value).getTime();
  if (!Number.isFinite(at) || at <= now.getTime()) return "past";
  return at > now.getTime() + RETURN_MAX_DAYS * 24 * HOUR_MS ? "tooFar" : null;
}
export const toIso = (localValue: string): string | null => (localValue === "" || Number.isNaN(new Date(localValue).getTime()) ? null : new Date(localValue).toISOString());

/* ---- Visitors ---- */
export interface VisitorDraft { orgPatientId: string; contactId: string; name: string; relation: string }
export type VisitorProblem = "resident" | "name";
export function visitorInput(draft: VisitorDraft): { input: VisitorInput | null; problem: VisitorProblem | null } {
  if (draft.orgPatientId === "") return { input: null, problem: "resident" };
  if (draft.contactId !== "") return { input: { contactId: draft.contactId, visitorName: null, relation: null }, problem: null };
  const name = draft.name.trim().slice(0, VISITOR_NAME_MAX);
  if (name === "") return { input: null, problem: "name" };
  return { input: { contactId: null, visitorName: name, relation: draft.relation.trim().slice(0, VISITOR_RELATION_MAX) || null }, problem: null };
}

/* ---- Incidents ---- */
export const INCIDENT_DEFAULT_SPAN = 30;
export const incidentRange = (today: string): { from: string; to: string } => ({ from: addDays(today, -(INCIDENT_DEFAULT_SPAN - 1)), to: today });
export const isIncidentRange = (from: string, to: string): boolean => from <= to && addDays(from, INCIDENT_LIMITS.rangeDays - 1) >= to;
/** The list's filters as an address may set them (`from`, `to`, `unit`, `kind`, from the patterns view); anything unreadable is the default. */
export function incidentQueryFrom(address: Pick<URLSearchParams, "get">, today: string): { from: string; to: string; unitId: string | null; kind: IncidentKind | null } {
  const from = address.get("from") ?? "";
  const to = address.get("to") ?? "";
  const isGiven = /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && isIncidentRange(from, to);
  return { ...(isGiven ? { from, to } : incidentRange(today)), unitId: address.get("unit"), kind: INCIDENT_KINDS.find((value) => value === address.get("kind")) ?? null };
}
export interface IncidentDraft { orgPatientId: string; kind: string; severity: string; occurredAt: string; placeCode: string; placeNote: string; description: string; actionTaken: string; notified: readonly string[] }
export type IncidentField = "orgPatientId" | "kind" | "severity" | "occurredAt" | "placeCode" | "description";
/** What is missing or out of the server's window (not later than now, not older than seven days). */
export function incidentProblems(draft: IncidentDraft, now: Date): IncidentField[] {
  const at = new Date(draft.occurredAt).getTime();
  const isTimeOk = Number.isFinite(at) && at <= now.getTime() && at >= now.getTime() - INCIDENT_LIMITS.backDays * 24 * HOUR_MS;
  const missing: [IncidentField, boolean][] = [["orgPatientId", draft.orgPatientId === ""], ["kind", draft.kind === ""], ["severity", draft.severity === ""], ["occurredAt", !isTimeOk], ["placeCode", draft.placeCode === ""], ["description", draft.description.trim() === ""]];
  return missing.filter(([, isMissing]) => isMissing).map(([field]) => field);
}
export const toIncidentInput = (draft: IncidentDraft): IncidentInput => ({
  kind: draft.kind as IncidentInput["kind"], severity: draft.severity as IncidentInput["severity"], placeCode: draft.placeCode as IncidentInput["placeCode"],
  occurredAt: new Date(draft.occurredAt).toISOString(), placeNote: draft.placeNote.trim() || null, description: draft.description.trim(), actionTaken: draft.actionTaken.trim() || null,
  notified: draft.notified as IncidentInput["notified"],
});

/** Kind × unit of a month: one line per kind that happened, a column per unit, and the totals of both. */
export interface IncidentMatrix { units: { unitId: string | null; unitName: string | null }[]; lines: { kind: IncidentKind; cells: number[]; total: number; severe: number }[]; totals: number[]; total: number }
export function incidentMatrix(report: Pick<IncidentReport, "units" | "table">): IncidentMatrix {
  const known = new Set(report.units.map((unit) => unit.unitId));
  /* An incident of a unit the answer does not name (or of no unit) is counted in a last column without a name. */
  const hasOther = report.table.some((cell) => !known.has(cell.unitId));
  const columns = [...report.units.map((unit) => ({ ...unit, isOther: false })), ...(hasOther ? [{ unitId: null, unitName: null, isOther: true }] : [])];
  const lines = INCIDENT_KINDS.flatMap((kind) => {
    const cells = report.table.filter((cell) => cell.kind === kind);
    if (cells.length === 0) return [];
    const perUnit = columns.map((column) => cells.filter((cell) => (column.isOther ? !known.has(cell.unitId) : cell.unitId === column.unitId)).reduce((sum, cell) => sum + cell.count, 0));
    return [{ kind, cells: perUnit, total: cells.reduce((sum, cell) => sum + cell.count, 0), severe: cells.reduce((sum, cell) => sum + cell.severeCount, 0) }];
  });
  const totals = columns.map((_, index) => lines.reduce((sum, line) => sum + (line.cells[index] ?? 0), 0));
  return { units: columns.map(({ unitId, unitName }) => ({ unitId, unitName })), lines, totals, total: lines.reduce((sum, line) => sum + line.total, 0) };
}

/** The CSV of a month: no description (the report does not carry it), codes turned into words by the caller. */
export const INCIDENT_CSV_COLUMNS = ["occurredAt", "resident", "unit", "kind", "severity", "status", "place", "placeNote", "actionTaken", "notified", "reporter", "source", "updates"] as const;
export interface IncidentCsvWords { dateTime: (iso: string) => string; word: (group: "kind" | "severity" | "status" | "place" | "notified" | "source", code: string) => string }
export const incidentCsvLine = (row: IncidentReportRow, words: IncidentCsvWords): CsvCell[] => [
  words.dateTime(row.occurredAt), row.residentName, row.unitName, words.word("kind", row.kind), words.word("severity", row.severity), words.word("status", row.status), words.word("place", row.placeCode),
  row.placeNote, row.actionTaken, row.notified.map((code) => words.word("notified", code)).join(", "), row.reporterName, words.word("source", row.source), row.updateCount,
];

/* ---- Unit chart ---- */
/** The dose times of a resident's medications, each once, in order. */
export const slotTimes = (resident: UnitMarResident): string[] => [...new Set(resident.medications.flatMap((medication) => medication.slots.map((slot) => slot.doseTime)))].sort();

/* ---- Care ---- */
/** What counts as done in a cell: done and partly done (the rule of the app's own counter). */
export const careDone = (counts: CareCounts): number => counts.done + counts.partial;
export const careShort = (counts: CareCounts): number => counts.refused + counts.notDone;
/** Nothing planned and nothing recorded: the cell is empty. */
export const isCareCellEmpty = (counts: CareCounts): boolean => counts.planned === 0 && careDone(counts) + careShort(counts) === 0 && !counts.totalMl;
/** A past day whose plan was not met, or any day with a refusal: the cell is marked. */
export const isCareCellShort = (counts: CareCounts, isPastDay: boolean): boolean => careShort(counts) > 0 || (isPastDay && careDone(counts) < counts.planned);
export const careTotals = (residents: readonly CareResident[]): Record<CareCategory, { planned: number; done: number }> =>
  Object.fromEntries(CARE_CATEGORIES.map((category) => [category, residents.reduce((sum, resident) => ({ planned: sum.planned + resident.categories[category].planned, done: sum.done + careDone(resident.categories[category]) }), { planned: 0, done: 0 })])) as Record<CareCategory, { planned: number; done: number }>;

export interface CarePlanDraft { category: string; title: string; timesPerDay: string; targetMl: string; note: string }
export type CarePlanField = "category" | "title" | "timesPerDay" | "targetMl";
const wholeIn = (text: string, min: number, max: number): number | null => (/^\d+$/.test(text.trim()) && Number(text.trim()) >= min && Number(text.trim()) <= max ? Number(text.trim()) : null);
export function carePlanInput(draft: CarePlanDraft): { input: CarePlanInput | null; problems: CarePlanField[] } {
  const category = CARE_CATEGORIES.find((value) => value === draft.category) ?? null;
  const title = draft.title.trim();
  const timesPerDay = wholeIn(draft.timesPerDay, CARE_LIMITS.timesMin, CARE_LIMITS.timesMax);
  const hasTarget = category === "fluid" && draft.targetMl.trim() !== "";
  const targetMl = hasTarget ? wholeIn(draft.targetMl, CARE_LIMITS.mlMin, CARE_LIMITS.mlMax) : null;
  const problems: CarePlanField[] = [...(category ? [] : (["category"] as const)), ...(title === "" ? (["title"] as const) : []), ...(timesPerDay === null ? (["timesPerDay"] as const) : []), ...(hasTarget && targetMl === null ? (["targetMl"] as const) : [])];
  if (problems.length > 0 || !category || timesPerDay === null) return { input: null, problems };
  return { input: { category, title, timesPerDay, targetMl, note: draft.note.trim() || null }, problems: [] };
}
