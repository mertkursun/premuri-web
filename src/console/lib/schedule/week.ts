import type { LiveShift, OrgShift, OrgVisit, ShiftInput, StaffLink } from "../../types/org";
import { addDays, localDay } from "../format";
import { localTime, zonedInstant } from "./zoned";

/** Pure rules of the shift schedule (DESIGN-CONSOLE §8.11). Days are `YYYY-MM-DD` in the organization's time zone. */
export type ScheduleView = "patient" | "carer";
export const WEEK_DAYS = 7;
export const MAX_SHIFT_MS = 16 * 60 * 60_000;
export const MAX_AHEAD_DAYS = 90;
export const NOTE_MAX = 200;
/** A caregiver who has not checked in this long after the start is shown as missing. */
const CHECKIN_GRACE_MS = 15 * 60_000;

export const isDay = (value: string | null): value is string => value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
export const mondayOf = (day: string): string => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
export const weekDays = (monday: string): string[] => Array.from({ length: WEEK_DAYS }, (_, index) => addDays(monday, index));

/** A shift without its group or account stands in a row of its own, by the patient record or the name on record. */
export const rowOf = (shift: OrgShift, view: ScheduleView): string =>
  view === "patient" ? (shift.groupId ?? `gone:${shift.orgPatientId ?? ""}`) : (shift.caregiverUserId ?? `gone:${shift.caregiverName ?? ""}`);
export const cellKey = (row: string, day: string): string => `${row}|${day}`;

/** Shifts by row and start day, each cell in time order. A night shift stands on the day it starts. */
export function groupByCell(shifts: readonly OrgShift[], view: ScheduleView, timeZone: string): ReadonlyMap<string, OrgShift[]> {
  const cells = new Map<string, OrgShift[]>();
  [...shifts]
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id))
    .forEach((shift) => {
      const key = cellKey(rowOf(shift, view), localDay(new Date(shift.startsAt), timeZone));
      cells.set(key, [...(cells.get(key) ?? []), shift]);
    });
  return cells;
}

export const totalMs = (shifts: readonly OrgShift[]): number => shifts.reduce((sum, shift) => sum + Date.parse(shift.endsAt) - Date.parse(shift.startsAt), 0);

export type ShiftSpan = Pick<ShiftInput, "startsAt" | "endsAt">;
/** The same clock times on another day. The real length may change by an hour across a clock change. */
export function spanOn(shift: ShiftSpan, day: string, timeZone: string): ShiftSpan {
  const start = new Date(shift.startsAt);
  const end = new Date(shift.endsAt);
  const nights = Math.round((Date.parse(localDay(end, timeZone)) - Date.parse(localDay(start, timeZone))) / 86_400_000);
  return {
    startsAt: zonedInstant(day, localTime(start, timeZone), timeZone).toISOString(),
    endsAt: zonedInstant(addDays(day, nights), localTime(end, timeZone), timeZone).toISOString(),
  };
}

/** The shift in another cell: another day, and the patient or the caregiver of that row. */
export const moveShift = (shift: LiveShift, target: { row: string; day: string }, view: ScheduleView, timeZone: string): ShiftInput => ({
  groupId: view === "patient" ? target.row : shift.groupId,
  caregiverUserId: view === "carer" ? target.row : shift.caregiverUserId,
  ...spanOn(shift, target.day, timeZone),
  note: shift.note,
});

/** The caregiver's other shift that shares time with this one. Touching ends are allowed, as on the server. */
export function findOverlap(input: Pick<ShiftInput, "caregiverUserId" | "startsAt" | "endsAt">, shifts: readonly OrgShift[], ignoreId: string | null = null): OrgShift | null {
  const from = Date.parse(input.startsAt);
  const to = Date.parse(input.endsAt);
  return shifts.find((shift) => shift.id !== ignoreId && shift.caregiverUserId === input.caregiverUserId && Date.parse(shift.startsAt) < to && Date.parse(shift.endsAt) > from) ?? null;
}

export interface AssignmentIndex { has: (groupId: string, userId: string) => boolean; usersOf: (groupId: string) => string[] }
/** Who may take shifts in which group: active staff with a staff row there. */
export function indexAssignments(links: readonly StaffLink[], staff: readonly { memberId: string; userId: string; status: string }[]): AssignmentIndex {
  const active = new Map(staff.filter((member) => member.status === "active").map((member) => [member.memberId, member.userId]));
  const pairs = links.flatMap((link) => (active.has(link.memberId) ? [{ groupId: link.groupId, userId: active.get(link.memberId) as string }] : []));
  const known = new Set(pairs.map((pair) => cellKey(pair.groupId, pair.userId)));
  return { has: (groupId, userId) => known.has(cellKey(groupId, userId)), usersOf: (groupId) => pairs.filter((pair) => pair.groupId === groupId).map((pair) => pair.userId) };
}

export type DropRefusal = "past" | "consent" | "assignment" | "range";
/** Why a shift may not go to a cell; null when it may. */
export function refuseDrop(input: ShiftInput, day: string, context: { today: string; openGroups: ReadonlySet<string>; assignments: AssignmentIndex }): DropRefusal | null {
  if (day < context.today) return "past";
  if (day > addDays(context.today, MAX_AHEAD_DAYS)) return "range";
  if (!context.openGroups.has(input.groupId)) return "consent";
  return context.assignments.has(input.groupId, input.caregiverUserId) ? null : "assignment";
}

export type BlockState = "planned" | "running" | "done" | "missing";
export interface BlockInfo { state: BlockState; isOffline: boolean; isCorrected: boolean }
/** What the visits say about a shift. Voided visits do not count. */
export function blockInfo(shift: OrgShift, visits: readonly OrgVisit[], now: Date): BlockInfo {
  const own = visits.filter((visit) => visit.shiftId === shift.id && visit.status !== "voided");
  const flags = { isOffline: own.some((visit) => visit.isOffline), isCorrected: own.some((visit) => visit.isCorrected) };
  if (own.some((visit) => visit.status === "open")) return { state: "running", ...flags };
  if (own.length > 0) return { state: "done", ...flags };
  return { state: now.getTime() > Date.parse(shift.startsAt) + CHECKIN_GRACE_MS ? "missing" : "planned", ...flags };
}
