import type { CsvCell } from "../csv";
import type { DutySession } from "../../types/facility";

/** Duty sessions: length, marks and the CSV. */
export const DUTY_MARKS = ["auto_closed", "offline"] as const;
export type DutyMark = (typeof DUTY_MARKS)[number];

/** How long the session lasted; an open one runs until `now`. */
export const dutyLengthMs = (session: Pick<DutySession, "startedAt" | "endedAt">, now: Date): number =>
  Math.max(0, (session.endedAt ? Date.parse(session.endedAt) : now.getTime()) - Date.parse(session.startedAt));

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
