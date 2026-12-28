import { PLAN_STATUSES, type PlanDraft, type PlanDraftSaved, type PlanItem, type PlanVersionDetail, type PlanVersionRow, type PlanVersions } from "../../types/facilityG2bCare";
import { CARE_CATEGORIES } from "../../types/facilityGaps2";
import { isRow, num, oneOf, str, strict, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { anything, runFacilityMed } from "./call";

/**
 * Versions of a resident's care plan (CARE-HOME-API §13.6). With the facility's switch on, the live items change only
 * when a draft is approved; with it off (the default) the plan is edited directly as before and nothing here is shown.
 */
function parseItem(r: Row): PlanItem | null {
  const category = oneOf(CARE_CATEGORIES, r.category);
  const title = str(r.title);
  const timesPerDay = num(r.times_per_day);
  return category && title && timesPerDay !== null ? { category, title, timesPerDay, itemId: str(r.item_id), targetMl: num(r.target_ml), note: str(r.note) } : null;
}
function parseDraft(value: unknown): PlanDraft | null {
  if (!isRow(value)) return null;
  const planId = str(value.plan_id);
  const version = num(value.version);
  const items = strict(value.items, parseItem);
  return planId && version !== null && items ? { planId, version, items, reviewDueOn: str(value.review_due_on), creatorName: str(value.creator_name), updatedAt: str(value.updated_at) } : null;
}
function parseVersionRow(r: Row): PlanVersionRow | null {
  const planId = str(r.plan_id);
  const version = num(r.version);
  const status = oneOf(PLAN_STATUSES, r.status);
  return planId && version !== null && status ? { planId, version, status, approvedAt: str(r.approved_at), approverName: str(r.approver_name), creatorName: str(r.creator_name), itemCount: num(r.item_count) ?? 0, reviewDueOn: str(r.review_due_on) } : null;
}
export function parsePlanVersions(data: unknown): PlanVersions | null {
  if (!isRow(data) || typeof data.approval_enabled !== "boolean") return null;
  const versions = strict(data.versions, parseVersionRow);
  /* A draft that cannot be read fails the answer: an editor opened without it would overwrite it. */
  const draft = data.draft == null ? null : parseDraft(data.draft);
  if (!versions || (data.draft != null && !draft)) return null;
  return { approvalEnabled: data.approval_enabled, canApprove: data.can_approve === true, draft, versions };
}
export function parsePlanVersion(data: unknown): PlanVersionDetail | null {
  if (!isRow(data)) return null;
  const planId = str(data.plan_id);
  const version = num(data.version);
  const status = oneOf(PLAN_STATUSES, data.status);
  const items = strict(data.items, parseItem);
  return planId && version !== null && status && items ? { planId, version, status, items, approvedAt: str(data.approved_at), approverName: str(data.approver_name), creatorName: str(data.creator_name), reviewDueOn: str(data.review_due_on) } : null;
}

/** One `view_group` audit row per call. */
export const fetchPlanVersions = (orgPatientId: string): Promise<OrgResult<PlanVersions>> =>
  runFacilityMed(() => getSupabase().rpc("org_care_plan_versions", { p_org_patient_id: orgPatientId }), parsePlanVersions);
export const fetchPlanVersion = (planId: string): Promise<OrgResult<PlanVersionDetail>> =>
  runFacilityMed(() => getSupabase().rpc("org_care_plan_version", { p_plan_id: planId }), parsePlanVersion);

/** Only the keys the server knows; `target_ml` goes with a fluid item only, an empty note is left out. */
export const planItemPayload = (item: PlanItem): Record<string, unknown> => ({
  ...(item.itemId ? { item_id: item.itemId } : {}),
  category: item.category, title: item.title, times_per_day: item.timesPerDay,
  ...(item.category === "fluid" && item.targetMl !== null ? { target_ml: item.targetMl } : {}),
  ...(item.note ? { note: item.note } : {}),
});
function parseSaved(data: unknown): PlanDraftSaved | null {
  if (!isRow(data)) return null;
  const planId = str(data.plan_id);
  const version = num(data.version);
  return planId && version !== null ? { planId, version, isNew: data.is_new === true } : null;
}
/** Creates the resident's one draft or rewrites it. An empty list is a valid draft. */
export const savePlanDraft = (orgPatientId: string, items: readonly PlanItem[], reviewDueOn: string | null): Promise<OrgResult<PlanDraftSaved>> =>
  runFacilityMed(() => getSupabase().rpc("org_care_plan_draft_save", { p_org_patient_id: orgPatientId, p_items: items.map(planItemPayload), p_review_due_on: reviewDueOn }), parseSaved);
export const discardPlanDraft = (planId: string): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("org_care_plan_draft_discard", { p_plan_id: planId }), anything);
/** Owner and manager: the draft becomes the version in force and its items the live items. */
export const approvePlan = (planId: string): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("org_care_plan_approve", { p_plan_id: planId }), anything);
