import type { CareCategory } from "./facilityGaps2";

/** Shapes of the care plan versions (`apps/premuri/docs/CARE-HOME-API.md` §13.6). */
export const PLAN_STATUSES = ["draft", "approved", "superseded", "discarded"] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];
export const PLAN_LIMITS = { items: 20, reviewDays: 730 } as const;

/** An item of a draft or of a frozen version. `itemId` names the live item it keeps; without one the item is new. */
export interface PlanItem { itemId: string | null; category: CareCategory; title: string; timesPerDay: number; targetMl: number | null; note: string | null }
export interface PlanDraft { planId: string; version: number; items: PlanItem[]; reviewDueOn: string | null; creatorName: string | null; updatedAt: string | null }
export interface PlanVersionRow { planId: string; version: number; status: PlanStatus; approvedAt: string | null; approverName: string | null; creatorName: string | null; itemCount: number; reviewDueOn: string | null }
export interface PlanVersions { approvalEnabled: boolean; canApprove: boolean; draft: PlanDraft | null; versions: PlanVersionRow[] }
export interface PlanVersionDetail { planId: string; version: number; status: PlanStatus; items: PlanItem[]; approvedAt: string | null; approverName: string | null; creatorName: string | null; reviewDueOn: string | null }
export interface PlanDraftSaved { planId: string; version: number; isNew: boolean }
