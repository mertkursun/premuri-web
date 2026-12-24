import type { OrgVisit, VisitPatch } from "../types/org";
import { localDay } from "./format";
import { localTime, zonedInstant } from "./schedule/zoned";

/** Pure rules of the visits screen (DESIGN-CONSOLE §8.12). */
export const VISIT_MARKS = ["needsFix", "open", "auto_closed", "corrected", "offline", "noLocation", "noShift", "voided"] as const;
export type VisitMark = (typeof VISIT_MARKS)[number];
export const REASON_MIN = 3;
export const REASON_MAX = 280;
const FUTURE_SLACK_MS = 5 * 60_000;
const MINUTE = 60_000;
/* org_correct_visit (20270110000022): the same two limits as the server. */
export const MAX_VISIT_HOURS = 24;
export const MAX_BACKDATE_DAYS = 7;
const MAX_VISIT_MS = MAX_VISIT_HOURS * 60 * MINUTE;
const MAX_BACKDATE_MS = MAX_BACKDATE_DAYS * 24 * 60 * MINUTE;

/** The first whole minute a check-in may be moved back to. */
export const earliestCheckIn = (visit: OrgVisit): Date | null => (visit.createdAt ? new Date(Math.ceil((Date.parse(visit.createdAt) - MAX_BACKDATE_MS) / MINUTE) * MINUTE) : null);

/** Closed by the system and not looked at yet: the times are a guess until someone corrects them. */
const needsFix = (visit: OrgVisit): boolean => visit.status === "auto_closed" && !visit.isCorrected;

export function hasMark(visit: OrgVisit, mark: VisitMark): boolean {
  if (mark === "needsFix") return needsFix(visit);
  if (mark === "corrected") return visit.isCorrected;
  if (mark === "offline") return visit.isOffline;
  if (mark === "noLocation") return visit.locationIn === "unavailable" || visit.locationOut === "unavailable";
  if (mark === "noShift") return visit.shiftId === null;
  return visit.status === mark;
}

export interface VisitFilter { groupId: string; caregiverUserId: string; mark: VisitMark | "" }
export const NO_VISIT_FILTER: VisitFilter = { groupId: "", caregiverUserId: "", mark: "" };
export const filterVisits = (visits: readonly OrgVisit[], filter: VisitFilter): OrgVisit[] =>
  visits.filter((visit) => (!filter.groupId || visit.groupId === filter.groupId) && (!filter.caregiverUserId || visit.caregiverUserId === filter.caregiverUserId) && (!filter.mark || hasMark(visit, filter.mark)));

/** Null while the length is unknown: no check-out, or the visit does not count. */
export function visitLength(visit: OrgVisit, now: Date): number | null {
  if (visit.status === "voided") return null;
  if (visit.checkOutAt) return Date.parse(visit.checkOutAt) - Date.parse(visit.checkInAt);
  return visit.status === "open" ? now.getTime() - Date.parse(visit.checkInAt) : null;
}

/** `YYYY-MM-DDTHH:MM` in the organization's time zone, the value of a `datetime-local` field. */
export const toLocalInput = (iso: string | null, timeZone: string): string => (iso ? `${localDay(new Date(iso), timeZone)}T${localTime(new Date(iso), timeZone)}` : "");
function fromLocalInput(value: string, timeZone: string): Date | null {
  const [day, time] = value.split("T");
  return day && time && /^\d{2}:\d{2}$/.test(time) ? zonedInstant(day, time, timeZone) : null;
}

export interface CorrectionDraft { checkIn: string; checkOut: string; isVoided: boolean; reason: string }
export type CorrectionProblem = "required" | "future" | "order" | "tooLong" | "tooEarly" | "refused" | "short" | "long" | "unchanged";
export type CorrectionErrors = Partial<Record<"checkIn" | "checkOut" | "reason" | "form", CorrectionProblem>>;

export const toCorrection = (visit: OrgVisit, timeZone: string): CorrectionDraft => ({ checkIn: toLocalInput(visit.checkInAt, timeZone), checkOut: toLocalInput(visit.checkOutAt, timeZone), isVoided: visit.status === "voided", reason: "" });

/** Only what changed goes to the server; an untouched field keeps its seconds. */
export function correctionPatch(visit: OrgVisit, draft: CorrectionDraft, timeZone: string): VisitPatch {
  const before = toCorrection(visit, timeZone);
  const checkIn = draft.checkIn === before.checkIn ? null : fromLocalInput(draft.checkIn, timeZone);
  const checkOut = draft.checkOut === before.checkOut ? null : fromLocalInput(draft.checkOut, timeZone);
  return {
    ...(checkIn ? { check_in_at: checkIn.toISOString() } : {}),
    ...(checkOut ? { check_out_at: checkOut.toISOString() } : {}),
    ...(draft.isVoided === before.isVoided ? {} : { status: draft.isVoided ? ("voided" as const) : ("completed" as const) }),
  };
}

/** The server's rules for the times a patch leads to, the untouched one included. A patch without a time is not measured. */
export function checkTimes(visit: OrgVisit, patch: VisitPatch, now: Date): CorrectionErrors {
  if (!patch.check_in_at && !patch.check_out_at) return {};
  const limit = now.getTime() + FUTURE_SLACK_MS;
  const from = Date.parse(patch.check_in_at ?? visit.checkInAt);
  const end = patch.check_out_at ?? visit.checkOutAt;
  const to = end ? Date.parse(end) : null;
  const isTooEarly = visit.createdAt !== null && from < Date.parse(visit.createdAt) - MAX_BACKDATE_MS;
  const checkOut = to === null ? null : to > limit ? "future" : to < from ? "order" : to - from > MAX_VISIT_MS ? "tooLong" : null;
  return {
    ...(from > limit ? { checkIn: "future" as const } : isTooEarly ? { checkIn: "tooEarly" as const } : {}),
    ...(checkOut ? { checkOut } : {}),
  };
}

export function checkCorrection(visit: OrgVisit, draft: CorrectionDraft, timeZone: string, now: Date): CorrectionErrors {
  const reason = draft.reason.trim();
  const patch = correctionPatch(visit, draft, timeZone);
  /* A finished visit cannot lose its check-out, and a visit that counts again needs one. */
  const needsOut = visit.checkOutAt !== null || (visit.status === "voided" && !draft.isVoided);
  const times: CorrectionErrors = {
    ...checkTimes(visit, patch, now),
    ...(fromLocalInput(draft.checkIn, timeZone) ? {} : { checkIn: "required" as const }),
    ...(!fromLocalInput(draft.checkOut, timeZone) && needsOut ? { checkOut: "required" as const } : {}),
  };
  return {
    ...times,
    ...(reason.length < REASON_MIN ? { reason: "short" as const } : reason.length > REASON_MAX ? { reason: "long" as const } : {}),
    ...(Object.keys(patch).length === 0 && Object.keys(times).length === 0 ? { form: "unchanged" as const } : {}),
  };
}

/**
 * The field a refused correction (INVALID_INPUT, which names none) belongs to. `current` is the visit as it stands now: someone
 * may have corrected it meanwhile. Without a visible cause the changed field gets the general text; null = no time was sent.
 */
export function refusedTimes(current: OrgVisit, patch: VisitPatch, now: Date): CorrectionErrors | null {
  const found = checkTimes(current, patch, now);
  if (Object.keys(found).length > 0) return found;
  if (patch.check_in_at) return { checkIn: "refused" };
  return patch.check_out_at ? { checkOut: "refused" } : null;
}
