import type { ImportKind, RowStatus } from "../../services/importContract";
import { toRole } from "./normalize";
import type { Field, PreparedRow, RawValues, RowIssue } from "./types";

/** What the preview shows of a row and what may be done about it. Pure. */
export interface RowText { name: string; sub: string; detail: string }
const join = (...parts: readonly (string | undefined)[]): string => parts.filter(Boolean).join(" · ");
const wholeName = (raw: RawValues): string => raw.full_name ?? [raw.first_name, raw.last_name].filter(Boolean).join(" ");

export function rowText(kind: ImportKind, { raw }: PreparedRow): RowText {
  switch (kind) {
    case "structure": return { name: raw.unit ?? "", sub: raw.unit_kind ?? "", detail: join(raw.room, raw.bed ?? raw.bed_count) };
    case "residents": return { name: wholeName(raw), sub: raw.external_ref ?? "", detail: join(raw.unit, raw.room, raw.bed) };
    case "patients": return { name: wholeName(raw), sub: raw.external_ref ?? "", detail: join(raw.area, raw.address) };
    case "contacts": return { name: raw.contact_name ?? "", sub: join(raw.relation, raw.phone), detail: join(raw.person_name, raw.person_ref) };
    case "staff": return { name: raw.email ?? "", sub: raw.full_name ?? "", detail: raw.role ?? "" };
  }
}

/** Codes the server gives without a field, and the cell that solves them. */
const FIELD_OF: Partial<Record<RowIssue["code"], Partial<Record<ImportKind, Field>>>> = {
  NAME_REQUIRED: { residents: "full_name", patients: "full_name" },
  BED_NOT_FOUND: { residents: "bed" },
  BED_CLOSED: { residents: "bed" },
  FACILITY_BED_OCCUPIED: { residents: "bed" },
  FACILITY_NO_CAPACITY: { residents: "bed" },
  UNIT_REQUIRED: { residents: "unit", structure: "unit" },
  UNIT_ARCHIVED: { residents: "unit", structure: "unit" },
  PERSON_REQUIRED: { contacts: "person_ref" },
  PERSON_NOT_FOUND: { contacts: "person_ref" },
  PERSON_AMBIGUOUS: { contacts: "person_ref" },
  EMAIL_INVALID: { staff: "email" },
};
/** The cell to correct; null = nothing in the row solves it, only leaving it out does. */
export function fieldToFix(kind: ImportKind, issue: RowIssue): Field | null {
  if (issue.code === "CONTACT_USE_RESIDENT") return null;
  return (issue.field as Field | null) ?? FIELD_OF[issue.code]?.[kind] ?? null;
}

const REQUIRED: Record<ImportKind, readonly Field[]> = {
  structure: ["unit", "room", "service_type"],
  residents: ["full_name", "first_name", "unit", "room"],
  patients: ["full_name", "first_name"],
  contacts: ["contact_name", "person_ref", "person_name"],
  staff: ["email"],
};
/** "Leave blank" is offered only where an empty cell is an answer, and only while there is something in it. */
export const canBlank = (kind: ImportKind, field: Field, raw: RawValues): boolean => !REQUIRED[kind].includes(field) && !/^contact\d_name$/.test(field) && raw[field] !== undefined;

const BULK_FROM = 3;
export interface IssueGroup { issue: RowIssue; field: Field; rows: number[] }
/** The same trouble in three rows or more, in a cell that may stay empty: one press solves all of them. */
export function bulkGroups(kind: ImportKind, rows: readonly PreparedRow[]): IssueGroup[] {
  const groups = rows.reduce<ReadonlyMap<string, IssueGroup>>((found, row) => {
    const hits = row.issues.flatMap((issue): IssueGroup[] => {
      const field = fieldToFix(kind, issue);
      return field && canBlank(kind, field, row.raw) ? [{ issue, field, rows: [row.row] }] : [];
    });
    return hits.reduce((all, hit) => {
      const key = `${hit.issue.code} ${hit.field}`;
      const before = all.get(key);
      return new Map([...all, [key, before ? { ...before, rows: [...new Set([...before.rows, ...hit.rows])] } : hit]]);
    }, found);
  }, new Map());
  return [...groups.values()].filter((group) => group.rows.length >= BULK_FROM);
}

/** Cells with a closed list of answers: the word written into the cell is one the rules know. */
export const FIELD_OPTIONS: Partial<Record<Field, readonly string[]>> = {
  gender: ["female", "male", "other"],
  role: ["caregiver", "coordinator", "manager"],
  service_type: ["care", "residential"],
  unit_kind: ["floor", "block", "ward"],
};

/** Trouble first (design §1.3). */
export const TABS: readonly RowStatus[] = ["error", "similar", "ready", "exists"];
export const firstTab = (counts: Record<RowStatus, number>): RowStatus => TABS.find((tab) => counts[tab] > 0) ?? "ready";

export const isManagerRow = (row: PreparedRow): boolean => row.needsApproval && toRole(String(row.values.role ?? "")) === "manager";
