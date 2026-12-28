import type { ServiceStatement } from "../types/homeGaps2";
import type { CsvCell } from "./csv";

/** Rules of the monthly service statement (CARE-HOME-API §12.9). */
export const STATEMENT_CSV_COLUMNS = ["patient", "ref", "day", "in", "out", "minutes", "carer", "status", "corrected"] as const;
export interface StatementWords { day: (day: string) => string; time: (iso: string) => string; status: (code: string) => string; yes: string; no: string }

/** One line per visit, in the server's order. */
export const statementCsvLines = (statement: ServiceStatement, words: StatementWords): CsvCell[][] =>
  statement.rows.flatMap((row) => row.visits.map((visit): CsvCell[] => [row.patientName, row.externalRef, words.day(visit.day), words.time(visit.checkInAt), visit.checkOutAt ? words.time(visit.checkOutAt) : null, visit.minutes, visit.caregiverName, words.status(visit.status), visit.isCorrected ? words.yes : words.no]));

/** "12 sa 30 dk" needs both parts; the caller words them. */
export const hoursAndMinutes = (minutes: number): { hours: number; minutes: number } => ({ hours: Math.floor(minutes / 60), minutes: minutes % 60 });
