import { describe, expect, it } from "vitest";
import { missingPlaces } from "../lib/import/missingPlaces";
import type { Structure } from "../types/facility";
import { CARE_CENTER, HOME, MIXED, prepare, problems, REST_HOME } from "./importRows";

const LONG = "a".repeat(501);

describe("residents (§4.2)", () => {
  const HEAD = ["Dosya No", "Adı Soyadı", "Doğum Tarihi", "Cinsiyet", "Kat", "Oda", "Yatak", "Yakını", "Yakınlık", "Yakın Tel", "TC Kimlik No", "Tanı"];

  it("prepares a messy but usable list, and sends no day, month or closed column", () => {
    const [first, second] = prepare("residents", [HEAD, ["42", "AYŞE  YILMAZ", "12.03.1941", "K", "1. Kat", "101", "A", "Ali Yılmaz", "Oğlu", "0532 123 45 67", "10000000146", "Demans"], ["43", "İsmail Işık", "1938", "Bay", "1. Kat", "101", "B", null, null, null, null, null]], REST_HOME);
    expect(first).toMatchObject({ row: 2, status: "ready", warnings: [], values: { external_ref: "42", birth_year: 1941, gender: "female", unit: "1. Kat", room: "101", bed: "A", contact1_name: "Ali Yılmaz", contact1_relation: "Oğlu", contact1_phone: "+905321234567" } });
    expect(second).toMatchObject({ status: "ready", warnings: ["NO_CONTACT"], values: { gender: "male" } });
    expect(JSON.stringify([first, second])).not.toMatch(/10000000146|Demans/);
    expect(JSON.stringify(first?.values)).not.toContain("12.03");
  });

  it("names every broken rule at its field", () => {
    expect(problems(prepare("residents", [HEAD,
      ["1", null, "1941", "K", null, null, null, null, null, null],
      ["2", "a".repeat(81), "1850", "?", null, null, null, null, null, null],
      ["9".repeat(41), "Ali Can", null, null, null, "101", null, null, null, null],
      ["4", "Can Er", null, null, "1. Kat", null, "A", null, null, "0532 123 45 67"],
      ["5", "Ece Su", null, null, "1. Kat", "2026-01-03", "A", "Su", null, "5,32E+09"],
      ["6", "Ela 10000000146", null, null, null, null, null, null, null, null],
      ["7", LONG, null, null, null, null, null, null, null, null],
    ], REST_HOME))).toEqual([
      [2, "error", "NAME_REQUIRED:full_name"],
      [3, "error", "NAME_TOO_LONG:full_name BIRTH_YEAR_INVALID:birth_year GENDER_INVALID:gender"],
      [4, "error", "REF_TOO_LONG:external_ref UNIT_REQUIRED:unit"],
      [5, "error", "ROOM_REQUIRED:room CONTACT_NAME_REQUIRED:contact1_name"],
      [6, "error", "STRUCTURE_INVALID:room PHONE_INVALID:contact1_phone"],
      [7, "error", "NATIONAL_ID_FOUND:full_name"],
      [8, "error", "NAME_TOO_LONG:full_name"],
    ]);
  });

  it("finds repeats inside the file and points at the first one", () => {
    expect(problems(prepare("residents", [HEAD,
      ["42", "Ayşe Kaya", null, null, "1. Kat", "101", "A"], ["42", "Ali Can", null, null, null, null, null], ["43", "AYSE KAYA", null, null, null, null, null],
      [null, "Ayşe  Kâya", null, null, null, null, null], ["44", "Ece Su", null, null, "1. KAT", "101", "a"],
    ], REST_HOME))).toEqual([
      [2, "ready", ""], [3, "error", "DUPLICATE_IN_FILE:external_ref@2"], [4, "ready", ""], [5, "similar", "NAME_MATCH:full_name@2"], [6, "error", "FACILITY_BED_OCCUPIED:bed@2"],
    ]);
  });

  it("skips blank lines and headers printed again, and keeps the numbers of the sheet", () => {
    expect(prepare("residents", [["Ad Soyad", "Oda"], ["Ali Can", null], [], ["Ad Soyad", "Oda"], ["Ece Su", null]]).map((row) => row.row)).toEqual([2, 5]);
  });

  it("checks a corrected cell again; an emptied one is empty", () => {
    const rows = [HEAD, ["1", "Ali Can", "1850", null, null, null, null, "Can", null, "123"]];
    expect(prepare("residents", rows, REST_HOME, { 2: { birth_year: " 1950 ", contact1_phone: "" } })[0]).toMatchObject({ status: "ready", values: { birth_year: 1950, contact1_name: "Can" } });
  });
});

describe("home-care patients (§4.2)", () => {
  it("joins first and last name, keeps the address, warns about a missing number", () => {
    expect(prepare("patients", [["Ad", "Soyad", "Ev Adresi", "İlçe"], ["Ayşe", "Kaya", "Örnek Mah. No: 1", "Kadıköy"]])[0]).toMatchObject({ status: "ready", warnings: ["NO_REF", "NO_CONTACT"], values: { full_name: "Ayşe Kaya", address: "Örnek Mah. No: 1", area: "Kadıköy" } });
    expect(problems(prepare("patients", [["Ad Soyad", "Adres", "Bölge"], ["Ali Can", "a".repeat(201), "b".repeat(41)]]))).toEqual([[2, "error", "ADDRESS_TOO_LONG:address AREA_TOO_LONG:area"]]);
  });
  it("asks for a country code outside Türkiye", () => {
    const rows = [["Ad Soyad", "Yakını", "Yakın Tel"], ["Ali Can", "Ece Can", "0532 123 45 67"]];
    expect(prepare("patients", rows)[0]?.status).toBe("ready");
    expect(problems(prepare("patients", rows, { ...HOME, country: "DE" }))).toEqual([[2, "error", "PHONE_INVALID:contact1_phone"]]);
  });
});

describe("units, rooms and beds (§4.1)", () => {
  it("fills merged cells down, counts the beds of a room, keeps one spelling", () => {
    const rows = prepare("structure", [["Kat", "Oda", "Yatak"], ["1. Kat", "101", "A"], [null, null, "B"], [null, "102", "A"], ["1. KAT", "103", "A"], ["B Blok", null, null]], REST_HOME);
    expect(rows.map((row) => row.values)).toEqual([
      { unit: "1. Kat", unit_kind: "floor", service_type: "residential", room: "101", room_capacity: 2, bed: "A" },
      { unit: "1. Kat", unit_kind: "floor", service_type: "residential", room: "101", room_capacity: 2, bed: "B" },
      { unit: "1. Kat", unit_kind: "floor", service_type: "residential", room: "102", room_capacity: 1, bed: "A" },
      { unit: "1. Kat", unit_kind: "floor", service_type: "residential", room: "103", room_capacity: 1, bed: "A" },
      { unit: "B Blok", unit_kind: "block", service_type: "residential" },
    ]);
  });
  it("a room is not borrowed from another unit, and a care home gives its own service type", () => {
    expect(problems(prepare("structure", [["Kat", "Oda", "Yatak"], ["1. Kat", "101", "A"], ["2. Kat", null, "B"]], CARE_CENTER))).toEqual([[2, "ready", ""], [3, "error", "ROOM_REQUIRED:room"]]);
    expect(prepare("structure", [["Kat"], ["1. Kat"]], CARE_CENTER)[0]?.values.service_type).toBe("care");
  });
  it("asks a mixed facility for the service type, once per unit", () => {
    const rows = [["Kat", "Oda", "Hizmet Türü"], ["1. Kat", "101", "Huzurevi"], ["2. Kat", "201", null], ["1. Kat", "102", "Bakım"]];
    expect(problems(prepare("structure", rows, MIXED))).toEqual([[2, "ready", ""], [3, "error", "STRUCTURE_INVALID:service_type"], [4, "error", "STRUCTURE_INVALID:service_type"]]);
    expect(prepare("structure", rows, { ...MIXED, unitServices: { "2. kat": "care" } })[1]).toMatchObject({ status: "ready", values: { service_type: "care" } });
  });
  it("keeps rooms within their capacity", () => {
    expect(problems(prepare("structure", [["Kat", "Oda", "Kapasite", "Yatak"], ["1", "101", "1", "A"], ["1", "101", "1", "B"], ["1", "102", "9", "A"], ["1", "101", "2", "C"], ["1", "101", "1", "A"], ["1", "103", null, "b".repeat(21)]], REST_HOME))).toEqual([
      [2, "ready", ""], [3, "error", "STRUCTURE_INVALID:bed"], [4, "error", "STRUCTURE_INVALID:room_capacity"], [5, "error", "STRUCTURE_INVALID:room_capacity"], [6, "error", "DUPLICATE_IN_FILE:bed@2"], [7, "error", "STRUCTURE_INVALID:bed"],
    ]);
    expect(prepare("structure", [["Kat", "Oda", "Yatak Sayısı"], ["1", "101", "3"], ["1", "102", "9"]], REST_HOME).map((row) => [row.status, row.values.bed_count, row.values.room_capacity])).toEqual([["ready", 3, 3], ["error", undefined, undefined]]);
  });
});

describe("relatives (§4.3) and staff (§4.4)", () => {
  it("needs a person and a name, keeps one primary, finds repeats", () => {
    const rows = prepare("contacts", [["Dosya No", "Hasta Adı", "Yakını", "Yakınlık", "Telefon", "Birincil"],
      ["42", null, "Ali Kaya", "Oğlu", "0532 123 45 67", "Evet"], ["42", null, "Ece Kaya", "Vasi", null, "Evet"], ["42", null, "ALİ KAYA", null, "+90 532 123 45 67", null], [null, null, "Can", null, null, null], [null, "Ayşe Kaya", null, null, null, null]]);
    expect(problems(rows)).toEqual([[2, "ready", ""], [3, "ready", ""], [4, "error", "DUPLICATE_IN_FILE:contact_name@2"], [5, "error", "PERSON_REQUIRED:person_name"], [6, "error", "CONTACT_NAME_REQUIRED:contact_name"]]);
    expect(rows.slice(0, 2).map((row) => row.values.is_primary)).toEqual([true, false]);
    expect(rows[1]?.values.relation).toBe("Vasi");
  });
  it("keeps the name of staff in the browser, defaults an unknown role, has a manager confirmed", () => {
    const rows = prepare("staff", [["Ad Soyad", "E-posta", "Görev"], ["Ali Can", "Ali.Can@Example.com", "Hemşire"], ["Ece Su", "ece@example.com", "Aşçı"], ["Can Er", "can@example.com", "Kurum Müdürü"], ["Can Er", "CAN@example.com", null], ["X", "x@", null], ["Y", null, null]]);
    expect(rows.map((row) => [row.status, row.values, row.needsApproval, row.warnings])).toEqual([
      ["ready", { email: "ali.can@example.com", role: "caregiver" }, false, []], ["ready", { email: "ece@example.com", role: "caregiver" }, false, ["ROLE_DEFAULTED"]],
      ["ready", { email: "can@example.com", role: "manager" }, true, []], ["error", { email: "can@example.com", role: "caregiver" }, false, []], ["error", { role: "caregiver" }, false, []], ["error", { role: "caregiver" }, false, []],
    ]);
  });
});

describe("one list, two imports (§3)", () => {
  it("finds exactly the units, rooms and beds that do not exist", () => {
    const structure = { units: [{ id: "u1", name: "1. Kat" }], rooms: [{ id: "r1", unitId: "u1", name: "101" }], beds: [{ id: "b1", roomId: "r1", label: "A" }] } as Structure;
    const residents = prepare("residents", [["Ad Soyad", "Kat", "Oda", "Yatak"], ["A B", "1. KAT", "101", "a"], ["C D", "1. Kat", "101", "B"], ["E F", "2. Kat", "201", "A"], ["G H", "2. Kat", "201", "B"], ["I J", "3. Kat", null, null], ["K L", null, null, null]], REST_HOME);
    const missing = missingPlaces(residents, structure, new Set([6]));
    expect(missing.counts).toEqual({ units: 1, rooms: 1, beds: 3 });
    expect(missing.rows.map((row) => row.row)).toEqual([3, 4, 5]);
  });
});

it("checks 2,000 rows quickly (§10: reading and checking within 3 s)", () => {
  const rows = [["Dosya No", "Ad Soyad", "Doğum Yılı", "Kat", "Oda", "Yatak", "Yakını", "Yakın Tel"], ...Array.from({ length: 2000 }, (_, i) => [`S-${i}`, `Kişi ${i}`, "1941", `${i % 5}. Kat`, `${i}`, "A", `Yakın ${i}`, "0532 123 45 67"])];
  const started = performance.now();
  expect(prepare("residents", rows, REST_HOME).filter((row) => row.status === "ready")).toHaveLength(2000);
  expect(performance.now() - started).toBeLessThan(2000);
});
