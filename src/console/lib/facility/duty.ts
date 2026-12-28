import type { CsvCell } from "../csv";
import type { DutySession, MissedShift } from "../../types/facility";

/** Duty sessions: length, marks and the CSV. */
export const DUTY_MARKS = ["auto_closed", "offline", "not_started"] as const;
export type DutyMark = (typeof DUTY_MARKS)[number];

/** How long the session lasted; an open one runs until `now`. */
export const dutyLengthMs = (session: Pick<DutySession, "startedAt" | "endedAt">, now: Date): number =>
  Math.max(0, (session.endedAt ? Date.parse(session.endedAt) : now.getTime()) - Date.parse(session.startedAt));

/**
 * Still open after its planned end. The server closes such a session on a timed job; until that job has run the
 * session is not "running" in any useful sense, and the list says so. A session without a plan cannot overrun.
 */
export const isOverrun = (session: Pick<DutySession, "endedAt" | "status" | "plannedEnd">, now: Date): boolean =>
  session.endedAt === null && session.status === "open" && session.plannedEnd !== null && Date.parse(session.plannedEnd) < now.getTime();

export const marksOf = (session: Pick<DutySession, "status" | "isOffline">): DutyMark[] => [...(session.status === "auto_closed" ? (["auto_closed"] as const) : []), ...(session.isOffline ? (["offline"] as const) : [])];

export interface DutyCsvWords {
  header: readonly string[];
  name: (session: DutySession) => string;
  unit: (unitId: string) => string;
  dateTime: (iso: string) => string;
  status: (session: DutySession) => string;
  mark: (mark: DutyMark) => string;
}
/** One row per session; text cells go through the CSV escape rule of `toCsv` (no cell is handed over as a formula). */
export function dutyCsvRows(sessions: readonly DutySession[], words: DutyCsvWords, now: Date): CsvCell[][] {
  return sessions.map((session) => [
    words.name(session),
    words.unit(session.unitId),
    session.plannedStart ? words.dateTime(session.plannedStart) : null,
    session.plannedEnd ? words.dateTime(session.plannedEnd) : null,
    words.dateTime(session.startedAt),
    session.endedAt ? words.dateTime(session.endedAt) : null,
    Math.round(dutyLengthMs(session, now) / 60_000),
    words.status(session),
    marksOf(session).map(words.mark).join(", "),
  ]);
}

/** A row of the duty list: a session, or a planned shift nobody started (`session` null). Newest first by what happened or was planned. */
export interface DutyRow { id: string; unitId: string; userId: string | null; nameOnRecord: string | null; plannedStart: string | null; plannedEnd: string | null; at: string; session: DutySession | null }
export function dutyRows(sessions: readonly DutySession[], missed: readonly MissedShift[]): DutyRow[] {
  const started = new Set(sessions.map((session) => session.id));
  return [
    ...sessions.map((session): DutyRow => ({ id: session.id, unitId: session.unitId, userId: session.userId, nameOnRecord: session.nameOnRecord, plannedStart: session.plannedStart, plannedEnd: session.plannedEnd, at: session.startedAt, session })),
    ...missed.filter((shift) => !started.has(shift.shiftId)).map((shift): DutyRow => ({ id: `missed-${shift.shiftId}`, unitId: shift.unitId, userId: shift.userId, nameOnRecord: null, plannedStart: shift.startsAt, plannedEnd: shift.endsAt, at: shift.startsAt, session: null })),
  ].sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id));
}
export const rowMarks = (row: Pick<DutyRow, "session">): DutyMark[] => (row.session ? marksOf(row.session) : ["not_started"]);

export interface MissedCsvWords { name: (row: DutyRow) => string; unit: (unitId: string) => string; dateTime: (iso: string) => string; status: string; mark: string }
/** The CSV row of a shift nobody started: the plan, no times, the mark in the status and the marks column. */
export const missedCsvRow = (row: DutyRow, words: MissedCsvWords): CsvCell[] => [
  words.name(row), words.unit(row.unitId), row.plannedStart ? words.dateTime(row.plannedStart) : null, row.plannedEnd ? words.dateTime(row.plannedEnd) : null, null, null, null, words.status, words.mark,
];
