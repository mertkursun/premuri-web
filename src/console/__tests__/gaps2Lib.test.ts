import { describe, expect, it } from "vitest";
import { careDone, carePlanInput, incidentCsvLine, incidentMatrix, incidentProblems, INCIDENT_CSV_COLUMNS, isCareCellEmpty, isCareCellShort, isIncidentRange, isReturnLate, returnProblem, visitorInput } from "../lib/facility/gaps2";
import { hoursAndMinutes, STATEMENT_CSV_COLUMNS, statementCsvLines } from "../lib/statement";
import type { CareCounts, IncidentReportRow } from "../types/facilityGaps2";

const now = new Date("2026-12-27T12:00:00Z");
const counts = (over: Partial<CareCounts> = {}): CareCounts => ({ planned: 3, done: 1, partial: 1, refused: 0, notDone: 0, totalMl: null, targetMl: null, ...over });

describe("return from leave", () => {
  it("is late two hours after the expected moment, as the server's alert", () => {
    expect(isReturnLate("2026-12-27T10:30:00Z", now)).toBe(false);
    expect(isReturnLate("2026-12-27T09:59:00Z", now)).toBe(true);
  });

  it("allows no date, refuses the past and more than 180 days", () => {
    const local = (date: Date) => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    expect(returnProblem("", now)).toBeNull();
    expect(returnProblem(local(new Date("2026-12-27T11:00:00Z")), now)).toBe("past");
    expect(returnProblem(local(new Date("2027-01-03T11:00:00Z")), now)).toBeNull();
    expect(returnProblem(local(new Date("2027-07-10T11:00:00Z")), now)).toBe("tooFar");
  });
});

describe("visitor entry", () => {
  it("wants a resident, then a contact or a typed name", () => {
    expect(visitorInput({ orgPatientId: "", contactId: "", name: "Murat", relation: "" }).problem).toBe("resident");
    expect(visitorInput({ orgPatientId: "p-1", contactId: "", name: "  ", relation: "" }).problem).toBe("name");
    expect(visitorInput({ orgPatientId: "p-1", contactId: "c1", name: "", relation: "" }).input).toEqual({ contactId: "c1", visitorName: null, relation: null });
    expect(visitorInput({ orgPatientId: "p-1", contactId: "", name: " Murat Demir ", relation: " " }).input).toEqual({ contactId: null, visitorName: "Murat Demir", relation: null });
  });
});

describe("incidents", () => {
  it("keeps the range inside 92 days", () => {
    expect(isIncidentRange("2026-10-01", "2026-12-31")).toBe(true);
    expect(isIncidentRange("2026-09-30", "2026-12-31")).toBe(false);
    expect(isIncidentRange("2026-12-31", "2026-12-01")).toBe(false);
  });

  it("names what is missing, and a time outside the server's window", () => {
    const draft = { orgPatientId: "p-1", kind: "fall", severity: "minor", occurredAt: "2026-12-27T11:00:00Z", placeCode: "room", placeNote: "", description: "Düştü.", actionTaken: "", notified: [] };
    expect(incidentProblems(draft, now)).toEqual([]);
    expect(incidentProblems({ ...draft, kind: "", description: " " }, now)).toEqual(["kind", "description"]);
    expect(incidentProblems({ ...draft, occurredAt: "2026-12-27T13:00:00Z" }, now)).toEqual(["occurredAt"]);
    expect(incidentProblems({ ...draft, occurredAt: "2026-12-19T11:00:00Z" }, now)).toEqual(["occurredAt"]);
  });

  it("builds kind × unit with totals, and a last column for an incident of an unnamed unit", () => {
    const matrix = incidentMatrix({ units: [{ unitId: "un-1", unitName: "1. Kat" }, { unitId: "un-2", unitName: "2. Kat" }], table: [{ kind: "fall", unitId: "un-1", count: 2, severeCount: 1 }, { kind: "fall", unitId: null, count: 1, severeCount: 0 }, { kind: "other", unitId: "un-2", count: 4, severeCount: 0 }] });
    expect(matrix.units.map((unit) => unit.unitName)).toEqual(["1. Kat", "2. Kat", null]);
    expect(matrix.lines).toEqual([{ kind: "fall", cells: [2, 0, 1], total: 3, severe: 1 }, { kind: "other", cells: [0, 4, 0], total: 4, severe: 0 }]);
    expect(matrix.totals).toEqual([2, 4, 1]);
    expect(matrix.total).toBe(7);
  });

  it("writes a CSV line without a description column", () => {
    const row: IncidentReportRow = { id: "i1", occurredAt: "2026-12-20T09:00:00Z", kind: "fall", severity: "severe", status: "closed", unitId: "un-1", unitName: "1. Kat", orgPatientId: "p-1", residentName: "Ayten Demir", placeCode: "room", placeNote: null, actionTaken: "Hekim arandı.", notified: ["family", "doctor"], reporterName: "Selin Akın", source: "mobile", updateCount: 2 };
    const line = incidentCsvLine(row, { dateTime: (iso) => iso, word: (group, code) => `${group}:${code}` });
    expect(INCIDENT_CSV_COLUMNS).not.toContain("description");
    expect(line).toHaveLength(INCIDENT_CSV_COLUMNS.length);
    expect(line).toEqual(["2026-12-20T09:00:00Z", "Ayten Demir", "1. Kat", "kind:fall", "severity:severe", "status:closed", "place:room", null, "Hekim arandı.", "notified:family, notified:doctor", "Selin Akın", "source:mobile", 2]);
  });
});

describe("daily care", () => {
  it("counts done and partly done, and marks a refusal or an unmet past day", () => {
    expect(careDone(counts())).toBe(2);
    expect(isCareCellShort(counts(), false)).toBe(false);
    expect(isCareCellShort(counts(), true)).toBe(true);
    expect(isCareCellShort(counts({ refused: 1 }), false)).toBe(true);
    expect(isCareCellEmpty(counts({ planned: 0, done: 0, partial: 0 }))).toBe(true);
    expect(isCareCellEmpty(counts({ planned: 0, done: 0, partial: 0, totalMl: 200 }))).toBe(false);
  });

  it("reads a plan item and keeps the target for fluid only", () => {
    expect(carePlanInput({ category: "", title: "", timesPerDay: "0", targetMl: "", note: "" }).problems).toEqual(["category", "title", "timesPerDay"]);
    expect(carePlanInput({ category: "fluid", title: "Su", timesPerDay: "6", targetMl: "50", note: "" }).problems).toEqual(["targetMl"]);
    expect(carePlanInput({ category: "fluid", title: " Su ", timesPerDay: "6", targetMl: "1500", note: " " }).input).toEqual({ category: "fluid", title: "Su", timesPerDay: 6, targetMl: 1500, note: null });
    expect(carePlanInput({ category: "hygiene", title: "Banyo", timesPerDay: "1", targetMl: "900", note: "Sabah" }).input).toEqual({ category: "hygiene", title: "Banyo", timesPerDay: 1, targetMl: null, note: "Sabah" });
  });
});

describe("service statement", () => {
  it("writes one CSV line per visit and splits minutes into hours", () => {
    const lines = statementCsvLines(
      { month: "2026-12-01", timeZone: "UTC", generatedAt: "", isTruncated: false, totals: { patients: 1, visitCount: 1, visitMinutes: 90, autoClosedCount: 0 }, rows: [{ orgPatientId: "op1", groupId: "g1", patientName: "Ayşe Yılmaz", externalRef: "D-1", visitCount: 1, visitMinutes: 90, autoClosedCount: 0, correctedCount: 1, visits: [{ visitId: "v1", day: "2026-12-03", checkInAt: "in", checkOutAt: null, minutes: 90, caregiverName: "Selin Akın", status: "auto_closed", isCorrected: true }] }] },
      { day: (day) => day, time: (iso) => iso, status: (code) => code, yes: "Evet", no: "Hayır" },
    );
    expect(lines).toEqual([["Ayşe Yılmaz", "D-1", "2026-12-03", "in", null, 90, "Selin Akın", "auto_closed", "Evet"]]);
    expect(lines[0]).toHaveLength(STATEMENT_CSV_COLUMNS.length);
    expect(hoursAndMinutes(150)).toEqual({ hours: 2, minutes: 30 });
  });
});
