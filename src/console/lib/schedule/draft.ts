import type { LiveShift, OrgShift, ShiftInput } from "../../types/org";
import { addDays, localDay } from "../format";
import { MAX_AHEAD_DAYS, MAX_SHIFT_MS, NOTE_MAX, isDay } from "./week";
import { localTime, zonedInstant } from "./zoned";

/** The shift form as typed: wall-clock values in the organization's time zone. */
export interface ShiftDraft { groupId: string; caregiverUserId: string; day: string; from: string; to: string; note: string }
export type DraftField = "groupId" | "caregiverUserId" | "day" | "from" | "to" | "note";
export type DraftErrors = Partial<Record<DraftField, "required" | "past" | "range" | "same" | "tooLong" | "noteLong">>;

export const toDraft = (shift: LiveShift, timeZone: string): ShiftDraft => ({
  groupId: shift.groupId,
  caregiverUserId: shift.caregiverUserId,
  day: localDay(new Date(shift.startsAt), timeZone),
  from: localTime(new Date(shift.startsAt), timeZone),
  to: localTime(new Date(shift.endsAt), timeZone),
  note: shift.note ?? "",
});

const isTime = (value: string): boolean => /^\d{2}:\d{2}$/.test(value);

/** An end that is not after the start belongs to the next day. Null while a field is missing. */
export function draftSpan(draft: ShiftDraft, timeZone: string): { startsAt: Date; endsAt: Date; isOvernight: boolean } | null {
  if (!isDay(draft.day) || !isTime(draft.from) || !isTime(draft.to)) return null;
  const isOvernight = draft.to <= draft.from;
  return { startsAt: zonedInstant(draft.day, draft.from, timeZone), endsAt: zonedInstant(isOvernight ? addDays(draft.day, 1) : draft.day, draft.to, timeZone), isOvernight };
}

/** `original` is the edited shift: a day in the past is refused only when it is new. */
export function checkDraft(draft: ShiftDraft, timeZone: string, today: string, original: OrgShift | null): DraftErrors {
  const span = draftSpan(draft, timeZone);
  const originalDay = original ? localDay(new Date(original.startsAt), timeZone) : null;
  const isLate = isDay(draft.day) && draft.day < today && draft.day !== originalDay;
  return {
    ...(draft.groupId ? {} : { groupId: "required" as const }),
    ...(draft.caregiverUserId ? {} : { caregiverUserId: "required" as const }),
    ...(!isDay(draft.day) ? { day: "required" as const } : isLate ? { day: "past" as const } : draft.day > addDays(today, MAX_AHEAD_DAYS) ? { day: "range" as const } : {}),
    ...(isTime(draft.from) ? {} : { from: "required" as const }),
    ...(!isTime(draft.to) ? { to: "required" as const } : draft.to === draft.from ? { to: "same" as const } : span && span.endsAt.getTime() - span.startsAt.getTime() > MAX_SHIFT_MS ? { to: "tooLong" as const } : {}),
    ...(draft.note.trim().length > NOTE_MAX ? { note: "noteLong" as const } : {}),
  };
}

export function toInput(draft: ShiftDraft, timeZone: string): ShiftInput | null {
  const span = draftSpan(draft, timeZone);
  return span ? { groupId: draft.groupId, caregiverUserId: draft.caregiverUserId, startsAt: span.startsAt.toISOString(), endsAt: span.endsAt.toISOString(), note: draft.note.trim() || null } : null;
}
