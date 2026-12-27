import type { BookEntry, BookKind, ConflictOutcome, ConflictResolution, ControlledCount, CountStatus, Mar, SlotState, VoidKind, VoidWhat, WitnessStatus } from "../../types/facilityMeds";
import type { CsvCell } from "../csv";

/**
 * CSV lines of what a medication page already holds (CARE-HOME-API §11.10: the file is made in the browser; no call,
 * so no audit row beyond the one the read itself wrote). One flat table: every line names its resident and medication.
 */
export const MAR_CSV_KINDS = ["slot", "prn", "other", "void", "conflict"] as const;
export type MarCsvKind = (typeof MAR_CSV_KINDS)[number];
export const MAR_CSV_COLUMNS = ["resident", "kind", "day", "time", "medication", "dosage", "state", "planned", "reason", "note", "recordedBy", "recordedAt", "witness", "voidedBy", "voidedAt", "detail"] as const;
export const BOOK_CSV_COLUMNS = ["resident", "medication", "dosage", "section", "at", "kind", "quantity", "balanceAfter", "expected", "status", "actor", "witness", "unwitnessed", "decidedAt"] as const;

/** Internal ids are shortened for file names: a name of a person never enters one. */
export const shortId = (id: string): string => id.replace(/-/g, "").slice(0, 8);

export interface MedCsvWords {
  kind: (kind: MarCsvKind) => string;
  state: (state: SlotState | ConflictOutcome) => string;
  reason: (code: string) => string;
  /** A name, or the words for an account that is gone. */
  person: (name: string | null) => string;
  witness: (status: WitnessStatus) => string;
  voidOf: (what: VoidWhat, kind: VoidKind) => string;
  resolution: (resolution: ConflictResolution | null) => string;
  dateTime: (iso: string) => string;
  yes: string;
  no: string;
  system: string;
  prompted: string;
  fromQueue: string;
  overLimit: string;
  conflicts: (count: number) => string;
  followup: (text: string, at: string) => string;
}

const join = (parts: readonly (string | null | false)[]): string | null => parts.filter((part): part is string => Boolean(part)).join(" · ") || null;

export function marCsvRows(mar: Mar, words: MedCsvWords): CsvCell[][] {
  const reason = (code: string | null) => (code ? words.reason(code) : null);
  const head = (kind: MarCsvKind, day: string | null, time: string | null, medication: { name: string; dosage: string | null } | null): CsvCell[] => [mar.displayName, words.kind(kind), day, time, medication?.name ?? null, medication?.dosage ?? null];
  const medicationOf = (medicationId: string) => mar.medications.find((item) => item.medicationId === medicationId) ?? null;
  const slots = mar.medications.flatMap((medication) =>
    medication.days.flatMap((day) =>
      day.slots.map((slot): CsvCell[] => [
        ...head("slot", day.day, slot.doseTime, medication), words.state(slot.state), slot.isPlanned ? words.yes : words.no, reason(slot.reasonCode), slot.note,
        slot.recordedAt ? words.person(slot.recordedByName) : null, slot.recordedAt ? words.dateTime(slot.recordedAt) : null,
        slot.witnessStatus ? join([slot.witnessName, words.witness(slot.witnessStatus)]) : null, null, null,
        join([slot.isPrompted && words.prompted, slot.isFromQueue && words.fromQueue, slot.conflicts > 0 && words.conflicts(slot.conflicts)]),
      ]),
    ),
  );
  const prn = mar.medications.flatMap((medication) =>
    medication.prn.map((dose): CsvCell[] => [
      ...head("prn", null, null, medication), words.state("given"), words.no, reason(dose.reasonCode), dose.note, words.person(dose.givenByName), words.dateTime(dose.givenAt),
      dose.witnessStatus ? join([dose.witnessName, words.witness(dose.witnessStatus)]) : null, null, null,
      join([dose.isOverLimit && words.overLimit, dose.followupAt ? words.followup(join([dose.followupNote, dose.followupByName]) ?? "", words.dateTime(dose.followupAt)) : null]),
    ]),
  );
  const other = mar.medications.flatMap((medication) =>
    medication.otherDoses.map((dose): CsvCell[] => [...head("other", null, null, medication), words.state("given"), words.no, null, null, words.person(dose.givenByName), words.dateTime(dose.givenAt), null, null, null, null]),
  );
  const voids = mar.voids.map((row): CsvCell[] => [
    ...head("void", row.doseDate, row.doseTime, medicationOf(row.medicationId)), words.voidOf(row.what, row.kind), null, null, null, words.person(row.recordedByName), null, null,
    row.isBySystem ? words.system : words.person(row.voidedByName), words.dateTime(row.voidedAt), null,
  ]);
  const conflicts = mar.conflicts.map((row): CsvCell[] => [
    ...head("conflict", row.doseDate, row.doseTime, medicationOf(row.medicationId)), words.state(row.outcome), null, null, null, words.person(row.recordedByName), words.dateTime(row.receivedAt), null, null, null,
    join([words.resolution(row.resolution), row.resolvedByName]),
  ]);
  return [...slots, ...prn, ...other, ...voids, ...conflicts];
}

export interface BookCsvWords {
  section: (section: "entry" | "count") => string;
  kind: (kind: BookKind) => string;
  status: (status: CountStatus) => string;
  person: (name: string | null) => string;
  dateTime: (iso: string) => string;
  yes: string;
  no: string;
}
export interface BookCsvHead { residentName: string; name: string; dosage: string | null }

export function bookCsvRows(head: BookCsvHead, entries: readonly BookEntry[], counts: readonly ControlledCount[], words: BookCsvWords): CsvCell[][] {
  const start = (section: "entry" | "count"): CsvCell[] => [head.residentName, head.name, head.dosage, words.section(section)];
  return [
    ...entries.map((row): CsvCell[] => [...start("entry"), words.dateTime(row.occurredAt), words.kind(row.kind), row.quantity, row.balanceAfter, null, null, words.person(row.actorName), row.witnessName, row.isUnwitnessed ? words.yes : words.no, null]),
    ...counts.map((row): CsvCell[] => [...start("count"), words.dateTime(row.createdAt), words.kind("count"), row.counted, null, row.expected, words.status(row.status), words.person(row.countedByName), row.witnessName, null, row.decidedAt ? words.dateTime(row.decidedAt) : null]),
  ];
}

/** A closing line under the table (DESIGN-CARE-HOME §4.9: the notice is the last line of a CSV), padded to the table's width. */
export const noteRow = (text: string, width: number): CsvCell[] => [text, ...Array.from({ length: width - 1 }, () => null)];
