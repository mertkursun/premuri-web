import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { addDays } from "../lib/format";
import { planCopy, type SkippedShift } from "../lib/schedule/copyWeek";
import { WEEK_DAYS } from "../lib/schedule/week";
import { isDemoRefusal, type OrgError } from "../services/errors";
import { createShift, fetchShiftsBetween } from "../services/shifts";
import type { OrgShift } from "../types/org";
import { keys } from "./queryKeys";
import { useOrgScope } from "./useOrgScope";
import { weekSpan, type ScheduleData } from "./useSchedule";

const PARALLEL = 4;
export interface CopyOutcome { targetMonday: string; added: number; skipped: SkippedShift[]; /** Shifts of the target week, to name what was in the way. */ known: OrgShift[] }

/** Copies a week one by one, so a shift the server refuses is listed instead of undoing the others. */
export function useCopyWeek(data: ScheduleData | null, monday: string, today: string) {
  const client = useQueryClient();
  const { orgId, timeZone } = useOrgScope();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<OrgError | null>(null);
  const [outcome, setOutcome] = useState<CopyOutcome | null>(null);

  const copy = async (): Promise<boolean> => {
    if (!data || isPending) return false;
    setIsPending(true);
    setError(null);
    const targetMonday = addDays(monday, WEEK_DAYS);
    const { fromIso, toIso } = weekSpan(targetMonday, timeZone);
    const existing = await fetchShiftsBetween(orgId, fromIso, toIso);
    if (!existing.ok) {
      setError(existing.error);
      setIsPending(false);
      return false;
    }
    /* A night shift that began before this week also shows here; it belongs to the week it started in. */
    const own = data.shifts.filter((shift) => Date.parse(shift.startsAt) >= Date.parse(weekSpan(monday, timeZone).fromIso));
    const plan = planCopy(own, existing.data, { timeZone, today, openGroups: data.openGroups, assignments: data.assignments });
    let refused: SkippedShift[] = [];
    for (let index = 0; index < plan.create.length; index += PARALLEL) {
      const part = plan.create.slice(index, index + PARALLEL);
      const answers = await Promise.all(part.map((item) => createShift(orgId, item.input)));
      /* A demo organization refuses every shift for the same reason: say it once instead of listing them all. */
      const demo = answers.find((answer) => !answer.ok && isDemoRefusal(answer.error));
      if (demo && !demo.ok) {
        setError(demo.error);
        setIsPending(false);
        return false;
      }
      refused = [...refused, ...part.flatMap((item, at): SkippedShift[] => {
        const answer = answers[at];
        return answer && !answer.ok ? [{ shift: item.shift, input: item.input, reason: answer.error.code === "ORG_SHIFT_OVERLAP" ? "overlap" : "failed" }] : [];
      })];
    }
    await client.invalidateQueries({ queryKey: keys.allShifts(orgId) });
    setOutcome({ targetMonday, added: plan.create.length - refused.length, skipped: [...plan.skipped, ...refused], known: existing.data });
    setIsPending(false);
    return true;
  };
  return { copy, isPending, error, outcome, dismiss: () => setOutcome(null) };
}
