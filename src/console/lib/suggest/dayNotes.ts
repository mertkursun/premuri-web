import type { SuggestText } from "../../hooks/useSuggestText";
import type { ClinicalTitle, UnitShift } from "../../types/facility";
import { summarizeDays } from "../facility/roster";
import type { Item } from "./items";

/** A unit's ratio and health staff for one day; `isWarning` marks the day in the strip. */
export interface DayNote { day: string; lines: readonly { label: string; value: string; warning: string | null }[]; isWarning: boolean }

export interface UnitDraft { days: readonly string[]; items: readonly Item[]; unitId: string; residents: number; limit: number | null; titleOf: (userId: string) => ClinicalTitle | null; text: SuggestText }

export function draftDays({ days, items, unitId, residents, limit, titleOf, text }: UnitDraft) {
  const shifts: UnitShift[] = items.filter((item) => item.memberId && item.targetId === unitId).map((item) => ({
    id: item.id, unitId, userId: text.userOf(item.memberId), nameOnRecord: null, startsAt: new Date(item.start).toISOString(), endsAt: new Date(item.end).toISOString(), templateId: null, isLead: false,
  }));
  return summarizeDays(days, shifts, residents, titleOf, text.timeZone, limit);
}

/** The narrow layout's version of the two rows below. */
export const facilityNotes = (props: UnitDraft): DayNote[] => draftDays(props).map((day) => ({
  day: day.day,
  isWarning: Boolean(day.overRatio) || !day.hasHealthStaff,
  lines: [
    { label: props.text.t("draft.residentsPer"), value: String(day.ratio ?? "–"), warning: day.overRatio ? props.text.t("draft.over") : null },
    { label: props.text.t("draft.health"), value: day.hasHealthStaff ? props.text.t("draft.yes") : "", warning: day.hasHealthStaff ? null : props.text.t("draft.none") },
  ],
}));

