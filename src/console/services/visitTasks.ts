import { TASK_SKIP_REASONS, TASK_STATUSES, type VisitTask, type VisitTaskMark, type VisitTaskMarks } from "../types/homeGaps2";
import { isRow, num, oneOf, run, str, strict, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/** The task template of a home-care patient and what was marked in a visit (CARE-HOME-API §12.8). A facility resident has none (NOT_FOUND). */
function parseTask(r: Row): VisitTask | null {
  const id = str(r.id);
  const title = str(r.title);
  return id && title ? { id, title, sort: num(r.sort) ?? 0, isActive: r.is_active !== false } : null;
}
export const parseVisitTasks = (data: unknown): VisitTask[] | null => (isRow(data) ? strict(data.items, parseTask) : null);

export const fetchVisitTasks = (orgPatientId: string): Promise<OrgResult<VisitTask[]>> =>
  run(() => getSupabase().rpc("org_visit_tasks", { p_org_patient_id: orgPatientId }), parseVisitTasks);

const saved = (data: unknown): true | null => (isRow(data) ? true : null);
/** `taskId` null adds a task. */
export const saveVisitTask = (orgPatientId: string, taskId: string | null, title: string, sort: number): Promise<OrgResult<true>> =>
  run(() => getSupabase().rpc("org_visit_task_save", { p_org_patient_id: orgPatientId, p_task_id: taskId, p_title: title, p_sort: sort }), saved);
/** What was marked in past visits stays. */
export const archiveVisitTask = (taskId: string): Promise<OrgResult<true>> =>
  run(() => getSupabase().rpc("org_visit_task_archive", { p_task_id: taskId }), saved);

function parseMark(r: Row): VisitTaskMark | null {
  const templateId = str(r.template_id);
  const title = str(r.title);
  const status = oneOf(TASK_STATUSES, r.status);
  return templateId && title && status ? { templateId, title, status, skipReason: oneOf(TASK_SKIP_REASONS, r.skip_reason_code), markedAt: str(r.marked_at) } : null;
}
function parseUnmarked(r: Row): { templateId: string; title: string } | null {
  const templateId = str(r.template_id);
  const title = str(r.title);
  return templateId && title ? { templateId, title } : null;
}
export function parseVisitTaskMarks(data: unknown): VisitTaskMarks | null {
  if (!isRow(data)) return null;
  const visitId = str(data.visit_id);
  const items = strict(data.items, parseMark);
  const unmarked = strict(data.unmarked, parseUnmarked);
  return visitId && items && unmarked ? { visitId, items, unmarked } : null;
}
export const fetchVisitTaskMarks = (visitId: string): Promise<OrgResult<VisitTaskMarks>> =>
  run(() => getSupabase().rpc("org_visit_task_marks", { p_visit_id: visitId }), parseVisitTaskMarks);
