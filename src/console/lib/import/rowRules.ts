import { serviceTypeOf, type ImportKind, type ImportWarning, type RowCode, type WireValues } from "../../services/importContract";
import type { FacilityKind, ServiceType } from "../../types/facility";
import * as text from "./normalize";
import type { Field, RawValues, RowIssue } from "./types";

/** The rules of one row, kind by kind (CONSOLE-IMPORT-PLAN §4). What several rows say about each other is in `crossCheck`. */

/** What the rules need to know besides the file. */
export interface ImportContext {
  /** Two-letter country of the organisation; only TR may leave out the country code of a phone. */
  country: string;
  thisYear: number;
  /** Null outside a facility. */
  facilityKind: FacilityKind | null;
  /** Mixed facility without such a column: the answer the user gave per unit, by `placeKey` of the unit's name. */
  unitServices: Readonly<Record<string, ServiceType>>;
  defaultRole: text.StaffRole;
}
export interface Checked { values: WireValues; issues: RowIssue[]; warnings: ImportWarning[]; needsApproval?: boolean }

const NAME_MAX = 80;
const REF_MAX = 40;
const ADDRESS_MAX = 200;
const AREA_MAX = 40;
const CONTACT_NAME_MAX = 120;
const RELATION_MAX = 40;
const UNIT_MAX = 60;
const ROOM_MAX = 40;
const BED_MAX = 20;
export const ROOM_BEDS_MAX = 8;

const issue = (code: RowCode, field: Field): RowIssue => ({ code, field });
/** A value and what is wrong with it; an empty cell is neither. */
interface Read<T> { value: T | undefined; issues: RowIssue[] }
const EMPTY: Read<never> = { value: undefined, issues: [] };

function readText(raw: RawValues, field: Field, max: number, tooLong: RowCode): Read<string> {
  const value = raw[field];
  if (value === undefined) return EMPTY;
  return [...value].length > max ? { value: undefined, issues: [issue(tooLong, field)] } : { value, issues: [] };
}
function readAs<T>(raw: RawValues, field: Field, parse: (value: string) => T | null, code: RowCode): Read<T> {
  const value = raw[field];
  const parsed = value === undefined ? undefined : parse(value);
  return parsed === null ? { value: undefined, issues: [issue(code, field)] } : { value: parsed, issues: [] };
}
function readPhone(raw: RawValues, field: Field, country: string): Read<string> {
  const read = readAs(raw, field, (value) => text.toPhone(value, country), "PHONE_INVALID");
  return text.isShortenedNumber(raw[field] ?? "") ? { ...read, issues: read.issues.map((item) => ({ ...item, hint: "PHONE_SHORTENED" })) } : read;
}
const readPlace = (raw: RawValues, field: Field, max: number): Read<string> => readAs(raw, field, (value) => (value.length <= max && !text.isDateCell(value) ? value : null), "STRUCTURE_INVALID");
const missing = (raw: RawValues, field: Field, code: RowCode): RowIssue[] => (raw[field] === undefined ? [issue(code, field)] : []);
/** Values that are empty leave no key behind. */
const compact = (values: { [K in keyof WireValues]: WireValues[K] | undefined }): WireValues => Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));

const RELATIVES = [
  { name: "contact1_name", relation: "contact1_relation", phone: "contact1_phone" },
  { name: "contact2_name", relation: "contact2_relation", phone: "contact2_phone" },
] as const satisfies readonly { name: Field; relation: Field; phone: Field }[];

function checkRelative(raw: RawValues, at: (typeof RELATIVES)[number], country: string): Checked {
  if (raw[at.name] === undefined && raw[at.relation] === undefined && raw[at.phone] === undefined) return { values: {}, issues: [], warnings: [] };
  const name = readText(raw, at.name, CONTACT_NAME_MAX, "NAME_TOO_LONG");
  /* The plan has no code for a long relation; the text of this field says what is meant. */
  const relation = readText(raw, at.relation, RELATION_MAX, "NAME_TOO_LONG");
  const phone = readPhone(raw, at.phone, country);
  return {
    values: compact({ [at.name]: name.value, [at.relation]: relation.value, [at.phone]: phone.value }),
    issues: [...missing(raw, at.name, "CONTACT_NAME_REQUIRED"), ...name.issues, ...relation.issues, ...phone.issues],
    warnings: [],
  };
}

function checkStay(raw: RawValues, context: ImportContext): Checked {
  const birth = readAs(raw, "birth_year", (value) => text.toBirthYear(value, context.thisYear), "BIRTH_YEAR_INVALID");
  const gender = readAs(raw, "gender", text.toGender, "GENDER_INVALID");
  const [unit, room, bed] = [readPlace(raw, "unit", UNIT_MAX), readPlace(raw, "room", ROOM_MAX), readPlace(raw, "bed", BED_MAX)];
  const isInUnit = raw.room !== undefined || raw.bed !== undefined;
  return {
    values: compact({ birth_year: birth.value, gender: gender.value, unit: unit.value, room: room.value, bed: bed.value }),
    issues: [...[birth, gender, unit, room, bed].flatMap((read) => read.issues), ...(isInUnit ? missing(raw, "unit", "UNIT_REQUIRED") : []), ...(raw.bed === undefined ? [] : missing(raw, "room", "ROOM_REQUIRED"))],
    warnings: raw.bed === undefined ? ["NO_BED"] : [],
  };
}

function checkHome(raw: RawValues): Checked {
  const [address, area] = [readText(raw, "address", ADDRESS_MAX, "ADDRESS_TOO_LONG"), readText(raw, "area", AREA_MAX, "AREA_TOO_LONG")];
  return { values: compact({ address: address.value, area: area.value }), issues: [...address.issues, ...area.issues], warnings: [] };
}

function checkPerson(raw: RawValues, context: ImportContext, own: Checked): Checked {
  const full = raw.full_name ?? ([raw.first_name, raw.last_name].filter(Boolean).join(" ") || undefined);
  const isSplit = raw.full_name === undefined && raw.first_name !== undefined;
  const name = readText(full === undefined ? {} : { full_name: full }, "full_name", NAME_MAX, "NAME_TOO_LONG");
  const nameIssues = [...(full === undefined ? [issue("NAME_REQUIRED", "full_name")] : []), ...name.issues.map((item) => (isSplit ? { ...item, field: "first_name" } : item))];
  const ref = readText(raw, "external_ref", REF_MAX, "REF_TOO_LONG");
  const relatives = RELATIVES.map((at) => checkRelative(raw, at, context.country));
  const hasContact = raw.contact1_name !== undefined || raw.contact2_name !== undefined;
  return {
    values: relatives.reduce<WireValues>((all, relative) => ({ ...all, ...relative.values }), { ...compact({ full_name: name.value, external_ref: ref.value }), ...own.values }),
    issues: [...nameIssues, ...ref.issues, ...own.issues, ...relatives.flatMap((relative) => relative.issues)],
    warnings: [...(raw.external_ref === undefined ? (["NO_REF"] as const) : []), ...own.warnings, ...(hasContact ? [] : (["NO_CONTACT"] as const))],
  };
}

function checkContact(raw: RawValues, context: ImportContext): Checked {
  const ref = readText(raw, "person_ref", REF_MAX, "REF_TOO_LONG");
  const person = readText(raw, "person_name", NAME_MAX, "NAME_TOO_LONG");
  const name = readText(raw, "contact_name", CONTACT_NAME_MAX, "NAME_TOO_LONG");
  const relation = readText(raw, "relation", RELATION_MAX, "NAME_TOO_LONG");
  const phone = readPhone(raw, "phone", context.country);
  return {
    values: compact({
      person_ref: ref.value, person_name: person.value, contact_name: name.value, relation: relation.value, phone: phone.value,
      is_primary: raw.is_primary === undefined ? undefined : text.toYesNo(raw.is_primary) === true,
    }),
    issues: [...(raw.person_ref === undefined ? missing(raw, "person_name", "PERSON_REQUIRED") : []), ...missing(raw, "contact_name", "CONTACT_NAME_REQUIRED"), ...[ref, person, name, relation, phone].flatMap((read) => read.issues)],
    warnings: [],
  };
}

function checkStructure(raw: RawValues, context: ImportContext): Checked {
  const [unit, room, bed] = [readPlace(raw, "unit", UNIT_MAX), readPlace(raw, "room", ROOM_MAX), readPlace(raw, "bed", BED_MAX)];
  const count = (field: Field) => readAs(raw, field, (value) => text.toCount(value, ROOM_BEDS_MAX), "STRUCTURE_INVALID");
  const [capacity, beds, kind] = [count("room_capacity"), count("bed_count"), readAs(raw, "unit_kind", text.toUnitKind, "STRUCTURE_INVALID")];
  /* A nursing home or a care home decides the service type by itself; only a mixed facility is asked. */
  const fixed = context.facilityKind === null ? null : serviceTypeOf[context.facilityKind];
  const service: Read<ServiceType> = fixed ? { value: fixed, issues: [] } : readAs(raw, "service_type", text.toServiceType, "STRUCTURE_INVALID");
  const serviceType = service.value ?? context.unitServices[text.placeKey(raw.unit ?? "")];
  const isServiceOpen = serviceType === undefined && service.issues.length === 0 && raw.unit !== undefined;
  const isInRoom = raw.bed !== undefined || raw.bed_count !== undefined || raw.room_capacity !== undefined;
  const isCountedTwice = raw.bed !== undefined && raw.bed_count !== undefined;
  return {
    values: compact({ unit: unit.value, unit_kind: kind.value ?? text.toUnitKind(raw.unit ?? "") ?? "floor", service_type: serviceType, room: room.value, room_capacity: capacity.value, bed: bed.value, bed_count: beds.value }),
    issues: [
      ...missing(raw, "unit", "UNIT_REQUIRED"), ...(isInRoom ? missing(raw, "room", "ROOM_REQUIRED") : []), ...[unit, room, bed, capacity, beds, kind, service].flatMap((read) => read.issues),
      ...(isServiceOpen ? [issue("STRUCTURE_INVALID", "service_type")] : []), ...(isCountedTwice ? [issue("STRUCTURE_INVALID", "bed_count")] : []),
    ],
    warnings: [],
  };
}

function checkStaff(raw: RawValues, context: ImportContext): Checked {
  const email = readAs(raw, "email", text.toEmail, "EMAIL_INVALID");
  const known = raw.role === undefined ? context.defaultRole : text.toRole(raw.role);
  const role = known ?? context.defaultRole;
  /* `full_name` stays in `raw`: it helps to recognise the row on the screen and is never sent. */
  return { values: compact({ email: email.value, role }), issues: [...missing(raw, "email", "EMAIL_INVALID"), ...email.issues], warnings: known === null ? ["ROLE_DEFAULTED"] : [], needsApproval: role === "manager" };
}

export function checkRow(kind: ImportKind, raw: RawValues, context: ImportContext): Checked {
  switch (kind) {
    case "structure": return checkStructure(raw, context);
    case "contacts": return checkContact(raw, context);
    case "staff": return checkStaff(raw, context);
    case "residents": return checkPerson(raw, context, checkStay(raw, context));
    case "patients": return checkPerson(raw, context, checkHome(raw));
  }
}
