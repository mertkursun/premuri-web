import type { PlanItem } from "../../types/facilityG2bCare";
import { PLAN_LIMITS } from "../../types/facilityG2bCare";
import { CARE_CATEGORIES, type CareCounts, type CarePlanItem, type CareResident } from "../../types/facilityGaps2";
import { addDays } from "../format";
import { carePlanInput, type CarePlanDraft, type CarePlanField } from "./gaps2";

/**
 * A care gap (CARE-HOME-API §13.7): planned care nobody marked. Every outcome is a record (done, partly, refused, not
 * done), so a refusal closes the gap: the count looks for what is unmarked, not for what was not done.
 */
export const careRecorded = (counts: CareCounts): number => counts.done + counts.partial + counts.refused + counts.notDone;
export const careGap = (counts: CareCounts): number => Math.max(0, counts.planned - careRecorded(counts));
export const residentGap = (resident: CareResident): number => CARE_CATEGORIES.reduce((sum, category) => sum + careGap(resident.categories[category]), 0);
export const withGaps = (residents: readonly CareResident[]): CareResident[] => residents.filter((resident) => residentGap(resident) > 0);

/** What `/console/care?unit=…&day=…&gaps=1` asks for (the link of a `care_gap` alert). A day out of reach is ignored. */
export interface CareAddress { unitId: string | null; day: string | null; isGapsOnly: boolean }
export function careAddress(query: URLSearchParams, today: string, dayReach: number): CareAddress {
  const day = query.get("day");
  const isDayOk = day !== null && /^\d{4}-\d{2}-\d{2}$/.test(day) && day <= today && day >= addDays(today, -dayReach);
  return { unitId: query.get("unit") || null, day: isDayOk && day !== today ? day : null, isGapsOnly: query.get("gaps") === "1" };
}

/* ---- Draft of a plan version (§13.6) ---- */
export interface PlanRow extends CarePlanDraft { key: string; itemId: string | null }
export const rowOfItem = (item: PlanItem, key: string): PlanRow => ({ key, itemId: item.itemId, category: item.category, title: item.title, timesPerDay: String(item.timesPerDay), targetMl: item.targetMl !== null ? String(item.targetMl) : "", note: item.note ?? "" });
/** The live items a new draft starts from: each keeps its id, so its care records stay with it. */
export const itemsOfLive = (items: readonly CarePlanItem[]): PlanItem[] => items.filter((item) => item.isActive).map((item) => ({ itemId: item.id, category: item.category, title: item.title, timesPerDay: item.timesPerDay, targetMl: item.targetMl, note: item.note }));
export const emptyRow = (key: string): PlanRow => ({ key, itemId: null, category: "", title: "", timesPerDay: "1", targetMl: "", note: "" });

export interface PlanRowsResult { items: PlanItem[] | null; problems: Record<string, CarePlanField[]> }
/** The field rules are the ones of a single plan item (§12.4). */
export function planRowsInput(rows: readonly PlanRow[]): PlanRowsResult {
  const parsed = rows.map((row) => ({ row, ...carePlanInput(row) }));
  const problems = Object.fromEntries(parsed.filter((entry) => entry.problems.length > 0).map((entry) => [entry.row.key, entry.problems]));
  if (rows.length > PLAN_LIMITS.items || parsed.some((entry) => !entry.input)) return { items: null, problems };
  return { items: parsed.flatMap((entry) => (entry.input ? [{ ...entry.input, itemId: entry.row.itemId }] : [])), problems: {} };
}
/** Empty is allowed; else today … today + 730 days. */
export const isReviewDayOk = (day: string, today: string): boolean => day === "" || (/^\d{4}-\d{2}-\d{2}$/.test(day) && day >= today && day <= addDays(today, PLAN_LIMITS.reviewDays));
/** Live items a draft does not name: approval archives them. */
export const archivedOnApproval = (live: readonly CarePlanItem[], draft: readonly PlanItem[]): number => {
  const named = new Set(draft.flatMap((item) => (item.itemId ? [item.itemId] : [])));
  return live.filter((item) => item.isActive && !named.has(item.id)).length;
};
