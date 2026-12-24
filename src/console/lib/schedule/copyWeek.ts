import { isLiveShift, type OrgShift, type ShiftInput } from "../../types/org";
import { addDays, localDay } from "../format";
import { findOverlap, moveShift, refuseDrop, spanOn, WEEK_DAYS, type AssignmentIndex, type DropRefusal, type ShiftSpan } from "./week";

export type SkipReason = DropRefusal | "overlap" | "gone" | "failed";
export interface SkippedShift { shift: OrgShift; /** Where the copy would have stood. */ input: ShiftSpan; reason: SkipReason }
export interface CopyPlan { create: { shift: OrgShift; input: ShiftInput }[]; skipped: SkippedShift[] }

interface CopyContext { timeZone: string; today: string; openGroups: ReadonlySet<string>; assignments: AssignmentIndex }

/**
 * Every shift of a week one week later, at the same clock times. Shifts already in the target week stay; a copy that would
 * clash with one of them (or with an earlier copy) is skipped with its reason. Running it twice adds nothing.
 */
export function planCopy(source: readonly OrgShift[], target: readonly OrgShift[], context: CopyContext): CopyPlan {
  return source.reduce<CopyPlan>(
    (plan, shift) => {
      const day = addDays(localDay(new Date(shift.startsAt), context.timeZone), WEEK_DAYS);
      if (!isLiveShift(shift)) return { ...plan, skipped: [...plan.skipped, { shift, input: spanOn(shift, day, context.timeZone), reason: "gone" }] };
      const input = moveShift(shift, { row: shift.groupId, day }, "patient", context.timeZone);
      const planned = plan.create.map((item) => ({ ...item.shift, ...item.input }));
      const reason = refuseDrop(input, day, context) ?? (findOverlap(input, [...target, ...planned]) ? "overlap" : null);
      return reason ? { ...plan, skipped: [...plan.skipped, { shift, input, reason }] } : { ...plan, create: [...plan.create, { shift, input }] };
    },
    { create: [], skipped: [] },
  );
}
