import { describe, expect, it } from "vitest";
import { DICTIONARY, lockOf, recognise } from "../lib/import/columnDictionary";
import { assignColumn, confirmSuggestions, findHeaderRow, mapColumns, mapHints, mappingIssues, withoutLocked } from "../lib/import/mapColumns";
import { cleanText, hasNationalId, importFold, placeKey, toBirthYear, toGender, toPhone, toRole, toUnitKind, toYesNo } from "../lib/import/normalize";
import { FIELDS } from "../lib/import/types";
import { IMPORT_KINDS, WIRE_FIELDS, type ImportKind } from "../services/importContract";
import sql from "./importSqlSamples.json";
import samples from "./importText.json";

const fieldsOf = (kind: ImportKind, header: string[], ...rows: (string | null)[][]) => mapColumns(kind, [header, ...rows], 0).map(({ field, state, lock }) => (state === "locked" ? `#${lock}` : state === "suggested" ? `${field}?` : field));

/** `importSqlSamples.json` is the block between the `$json$` marks of supabase/tests/org_import_samples.inc.sql, unchanged. */
describe("the server's own examples", () => {
  const same = (list: readonly { i: string; o: unknown }[], read: (value: string) => unknown) => expect(list.map(({ i }) => [i, read(i)])).toEqual(list.map(({ i, o }) => [i, o]));
  it("get the same answers here", () => {
    same(sql.text, (value) => cleanText(value) || null);
    same(sql.fold, importFold);
    same(sql.key, placeKey);
    same(sql.phone_tr, (value) => toPhone(value, "TR"));
    same(sql.phone_other, (value) => toPhone(value, "DE"));
    same(sql.national_id, hasNationalId);
  });
});

describe("text rules shared with SQL (importText.json)", () => {
  it.each(samples.text)("text %j", (from, to) => expect(cleanText(from as string)).toBe(to));
  it.each(samples.fold)("fold %j", (from, to) => expect(importFold(from as string)).toBe(to));
  it.each(samples.key)("key %j", (from, to) => expect(placeKey(from as string)).toBe(to));
  it.each(samples.phoneTr)("phone in Türkiye %j", (from, to) => expect(toPhone(from as string, "TR")).toBe(to));
  it.each(samples.phoneOther)("phone elsewhere %j", (from, to) => expect(toPhone(from as string, "DE")).toBe(to));
  it.each(samples.nationalId)("identity number %j", (from, to) => expect(hasNationalId(from as string)).toBe(to));
});

describe("values", () => {
  it("takes the year out of a date and guesses no century", () => {
    expect(["1941", "12.03.1941", "12/03/1941", "1941-03-12", "12 Mart 1941"].map((text) => toBirthYear(text, 2026))).toEqual([1941, 1941, 1941, 1941, 1941]);
    expect(["12.03.41", "1899", "2027", "15047", "1941-1942"].map((text) => toBirthYear(text, 2026))).toEqual([null, null, null, null, null]);
  });
  it("understands the usual words", () => {
    expect(["K", "KADIN", "Bayan", "F", "e", "Erkek", "Bay", "M", "Diğer", "?"].map(toGender)).toEqual(["female", "female", "female", "female", "male", "male", "male", "male", "other", null]);
    expect(["Evet", "HAYIR", "x", "✓", "1", "0", "belki"].map(toYesNo)).toEqual([true, false, true, true, true, false, null]);
    expect(["Kat", "A Blok", "B BLOĞU", "Alzheimer Servisi", "2. kat", "Lale"].map(toUnitKind)).toEqual(["floor", "block", "block", "ward", "floor", null]);
    expect(["Hasta Bakıcı", "HEMŞİRE", "Bakım Personeli", "Koordinatör", "Müdür Yardımcısı", "Yönetici", "Nurse", "Aşçı"].map(toRole)).toEqual(["caregiver", "caregiver", "caregiver", "coordinator", "manager", "manager", "caregiver", null]);
  });
});

describe("dictionary (plan §4)", () => {
  it("only names fields the kind has, and sends no key the server does not know", () => {
    for (const kind of IMPORT_KINDS) {
      expect(DICTIONARY[kind].map((entry) => entry.field).sort()).toEqual([...FIELDS[kind]].sort());
      const local = new Set(["first_name", "last_name", ...(kind === "staff" ? ["full_name"] : [])]);
      expect(FIELDS[kind].filter((field) => !local.has(field)).sort()).toEqual([...WIRE_FIELDS[kind]].sort());
    }
  });
  it("recognises each of its own names, and gives one name to one field", () => {
    for (const kind of IMPORT_KINDS) for (const { field, names } of DICTIONARY[kind]) for (const name of names) expect([kind, name, recognise(kind, name.toLocaleUpperCase("tr"))]).toEqual([kind, name, { field, isExact: true }]);
  });
  it("reads the headers of the plan", () => {
    expect(fieldsOf("structure", ["Kat", "Birim Türü", "Hizmet Türü", "Oda No", "Kişi Sayısı", "Yatak No"])).toEqual(["unit", "unit_kind", "service_type", "room", "room_capacity", "bed"]);
    expect(fieldsOf("residents", ["DOSYA NO", "ADI SOYADI", "DOĞUM TARİHİ", "CİNSİYET", "BİRİM", "ODA", "YATAK", "Yakını", "Yakınlık Derecesi", "Telefon"])).toEqual(["external_ref", "full_name", "birth_year", "gender", "unit", "room", "bed", "contact1_name", "contact1_relation", "contact1_phone?"]);
    expect(fieldsOf("patients", ["Hasta No", "Adı", "Soyadı", "Adres", "İlçe", "1. Yakın Adı Soyadı", "1. Yakın Tel", "2. Yakın Adı Soyadı", "2. Yakın Tel"])).toEqual(["external_ref", "first_name", "last_name", "address", "area", "contact1_name", "contact1_phone", "contact2_name", "contact2_phone"]);
    expect(fieldsOf("contacts", ["Hasta Adı", "Yakını", "Yakınlık", "GSM", "Öncelikli"])).toEqual(["person_name", "contact_name", "relation", "phone", "is_primary"]);
    expect(fieldsOf("staff", ["Personel Adı Soyadı", "E-Posta", "Ünvan"])).toEqual(["full_name", "email", "role"]);
    expect(fieldsOf("residents", ["File no", "First name", "Surname", "Date of birth", "Sex", "Floor", "Room no", "Bed", "Next of kin"])).toEqual(["external_ref", "first_name", "last_name", "birth_year", "gender", "unit", "room", "bed", "contact1_name"]);
  });
  it("offers what it only half knows, and leaves the rest alone", () => {
    expect(fieldsOf("residents", ["Ad", "Oda Numarası (yeni)", "Hobiler", "Doktor Telefonu"])).toEqual(["full_name?", "room?", null, null]);
    expect(fieldsOf("contacts", ["Dosya No", "Ad Soyad", "Telefon", "Telefon 2"])).toEqual(["person_ref", "contact_name?", "phone", null]);
    /* The relative's name is never taken for the resident's. */
    expect(fieldsOf("residents", ["Sorumlu Yakın Adı Soyadı (tam)"])[0]).not.toBe("full_name?");
  });
});

describe("closed columns (plan §4.5)", () => {
  it.each([
    ["identity", ["TC", "T.C. No", "TC Kimlik No", "TCKN", "TCKİMLİKNO", "Kimlik Numarası", "Kimliği", "Pasaport No", "SGK No", "Passport", "National ID"]],
    ["health", ["Tanı", "TANISI", "Teşhis", "Hastalıklar", "Hastalığı", "Alerji", "Kan Grubu", "İlaçlar", "KULLANDIĞI İLAÇLARI", "Reçete", "Doz", "Rapor Tarihi", "Bakım Derecesi", "Engel Oranı", "Diagnosis", "Blood type", "Medication", "Allergies", "Care level"]],
    ["note", ["Not", "NOTLAR", "Açıklama", "Gözlem", "Notes", "Comments"]],
    ["finance", ["Maaş", "IBAN", "Salary", "Aylık Ücreti"]],
  ])("%s", (reason, headers) => expect(headers.map((header) => [header, lockOf(header)])).toEqual(headers.map((header) => [header, reason])));

  it("closes nothing that is needed", () => {
    const needed = IMPORT_KINDS.flatMap((kind) => DICTIONARY[kind].flatMap((entry) => entry.names));
    expect([...needed, "Tanıdık", "Hasta Listesi", "Notre Dame Birimi"].filter((name) => lockOf(name) !== null)).toEqual([]);
  });
  it("cannot be opened by the user, and its values are emptied", () => {
    const rows = [["Ad Soyad", "TC", "Tanı"], ["Ayşe Kaya", "10000000146", "Demans"]];
    const columns = mapColumns("residents", rows, 0);
    expect(assignColumn("residents", columns, 1, "external_ref")).toEqual(columns);
    expect(withoutLocked(rows, columns, 0)[1]).toEqual(["Ayşe Kaya", null, null]);
  });
  it("closes a column of identity numbers whose header says nothing", () => {
    expect(fieldsOf("residents", ["Ad Soyad", "Numara", ""], ["Ayşe Kaya", "10000000146", "10000000146"], ["Ali Can", "10000000146", null])).toEqual(["full_name", "#identity", "#identity"]);
  });
});

describe("mapping", () => {
  it("finds the header below a title", () => {
    expect(findHeaderRow("residents", [["LALE HUZUREVİ SAKİN LİSTESİ"], [], ["Sıra", "Ad Soyad", "Oda"], ["1", "Ayşe Kaya", "101"]])).toBe(2);
    expect(findHeaderRow("residents", [["Ayşe Kaya", "101"]])).toBeNull();
  });
  it("gives a field to one column, moves it on request and asks for what is missing", () => {
    const columns = mapColumns("residents", [["Ad Soyad", "Oda", "Oda No", "Yatak Sırası"]], 0);
    expect(columns.map((column) => column.field)).toEqual(["full_name", "room", null, "bed"]);
    expect(mappingIssues("residents", columns)).toEqual([{ type: "unconfirmed", columns: [3] }]);
    const moved = assignColumn("residents", confirmSuggestions(columns), 2, "room");
    expect(moved.map((column) => column.field)).toEqual(["full_name", null, "room", "bed"]);
    expect(mappingIssues("residents", moved)).toEqual([]);
    expect(mappingIssues("residents", assignColumn("residents", moved, 2, null))).toEqual([{ type: "missing", anyOf: ["room"] }]);
    expect(assignColumn("residents", moved, 1, "address")).toEqual(moved);
    expect(mappingIssues("contacts", mapColumns("contacts", [["Telefon"]], 0))).toEqual([{ type: "missing", anyOf: ["person_ref", "person_name"] }, { type: "missing", anyOf: ["contact_name"] }]);
    expect(mappingIssues("residents", mapColumns("residents", [["Ad Soyad", "Ad", "Soyad"]], 0)).filter((item) => item.type === "conflict")).toHaveLength(2);
  });
  it("points out a room column that also holds the bed", () => {
    const hint = (rows: string[][]) => mapHints(mapColumns("residents", rows, 0), rows, 0);
    expect(hint([["Ad Soyad", "Birim", "Oda"], ["A B", "1. Kat", "101-A"], ["C D", "1. Kat", "101-B"], ["E F", "1. Kat", "102"]])).toEqual([{ code: "JOINED_ROOM_BED", column: 2 }]);
    expect(hint([["Ad Soyad", "Oda/Yatak"], ["A B", "101"]])).toEqual([{ code: "JOINED_ROOM_BED", column: 1 }]);
    expect(hint([["Ad Soyad", "Oda", "Yatak"], ["A B", "101-A", "1"]])).toEqual([]);
    expect(hint([["Ad Soyad", "Oda"], ["A B", "101"], ["C D", "Lale"]])).toEqual([]);
  });
});
