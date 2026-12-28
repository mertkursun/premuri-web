import { describe, expect, it } from "vitest";
import { fingerprintOf } from "../lib/import/fingerprint";
import { resultCsv } from "../lib/import/resultCsv";
import { toApply, totalsOf, withServerCheck } from "../lib/import/serverCheck";
import { INITIAL, wizardReducer, type WizardAction, type WizardState } from "../lib/import/wizard";
import * as select from "../lib/import/wizardSelectors";
import type { SheetTable } from "../lib/import/types";
import type { CheckedRow, ImportRecord } from "../services/importContract";
import { orgError } from "../services/errors";
import type { Facility, Structure } from "../types/facility";
import { prepare, REST_HOME } from "./importRows";

const LIST: SheetTable = {
  name: "Sakinler", issue: null,
  rows: [["Dosya No", "Ad Soyad", "TC", "Kat", "Oda", "Yatak"], ["1", "Ali Can", "10000000146", "1. Kat", "101", "A"], ["2", "Ece Su", null, "1. Kat", "101", "B"], ["2", "Can Er", null, null, null, null]],
};
const BYTES = new Uint8Array([1, 2, 3]);
const play = (actions: readonly WizardAction[], from: WizardState = INITIAL) => actions.reduce(wizardReducer, from);
const TO_FILE: WizardAction = { type: "kind", kind: "residents", audience: "facility", facilityId: "f1" };
const READ: WizardAction[] = [{ type: "reading", token: 1, name: "liste.xlsx" }, { type: "read", token: 1, source: { name: "liste.xlsx", bytes: BYTES, sheets: [LIST] } }];
const answer = (row: number, change: Partial<CheckedRow> = {}): CheckedRow => ({ row, status: "ready", code: null, field: null, warnings: [], matchId: null, matchRow: null, needsStructure: false, ...change });
const CHECKED: WizardAction[] = [{ type: "checkStarted" }, { type: "checkProgress", checked: new Map([[2, answer(2)], [3, answer(3)]]), capacity: { licensed: 2, inUse: 1, adds: 2 } }, { type: "checkEnded", error: null }];
const CONTEXT = { country: "TR", thisYear: 2026, facilityKind: REST_HOME.facilityKind };

describe("wizard", () => {
  it("walks from the kind to the result", () => {
    const preview = play([TO_FILE, ...READ, { type: "preview" }]);
    expect(preview).toMatchObject({ step: "preview", headerRow: 0, facilityId: "f1" });
    /* The closed column is gone from what the preview works with. */
    expect(JSON.stringify(preview.rows.slice(1))).not.toContain("10000000146");
    const confirm = play([...CHECKED, { type: "confirm" }], preview);
    expect(confirm.step).toBe("confirm");
    const run: WizardAction = { type: "run", batchKey: "b", parts: [{ kind: "structure", clientKey: "k1", total: 2 }, { kind: "residents", clientKey: "k2", total: 2 }] };
    expect(wizardReducer(confirm, run).step).toBe("confirm");
    const running = play([{ type: "authorise", isOn: true }, run], confirm);
    expect(running).toMatchObject({ step: "run", run: { status: "running" } });
    expect(wizardReducer(running, { type: "back" })).toBe(running);
    const half = play([{ type: "partEnded", part: 0, isFinished: true, error: null }, { type: "progress", part: 1, importId: "i", results: new Map(), done: 1 }, { type: "partEnded", part: 1, isFinished: false, error: orgError("ORG_BUSY") }], running);
    expect(half).toMatchObject({ step: "run", run: { status: "stopped", error: { code: "ORG_BUSY" } } });
    expect(half.run?.parts.map((part) => part.clientKey)).toEqual(["k1", "k2"]);
    expect(wizardReducer(half, { type: "showResult" }).step).toBe("result");
    expect(play([{ type: "resume" }, { type: "partEnded", part: 1, isFinished: true, error: null }], half)).toMatchObject({ step: "result", run: { status: "done" } });
  });

  it("asks what to do when the structure has gaps, and corrects what was left out in the same approval", () => {
    const at = play([TO_FILE, ...READ, { type: "preview" }, ...CHECKED, { type: "confirm" }, { type: "authorise", isOn: true }, { type: "run", batchKey: "b", parts: [{ kind: "structure", clientKey: "k1", total: 2 }, { kind: "residents", clientKey: "k2", total: 2 }] }]);
    const short = play([{ type: "progress", part: 0, importId: "s1", results: new Map(), done: 2 }, { type: "partEnded", part: 0, isFinished: true, error: null, bedless: 1 }], at);
    expect(short).toMatchObject({ step: "run", run: { status: "stopped", bedless: 1 } });
    const result = (row: number, status: "created" | "error") => ({ row, status, code: null, field: null, entityId: null, matchRow: null });
    const done = play([{ type: "resume" }, { type: "progress", part: 1, importId: "r1", results: new Map([[2, result(2, "created")], [3, result(3, "error")]]), done: 2 }, { type: "partEnded", part: 1, isFinished: true, error: null }], short);
    const fixing = wizardReducer(done, { type: "fix" });
    expect(fixing).toMatchObject({ step: "preview", session: { batchKey: "b", importIds: ["s1", "r1"] }, isAuthorised: false });
    expect([...fixing.session.settled.keys()]).toEqual([2]);
    expect(wizardReducer(fixing, { type: "back" }).step).toBe("result");
  });

  it("ignores a late answer about another file, and keeps the reason of a failure", () => {
    const reading = play([TO_FILE, { type: "reading", token: 1, name: "a" }, { type: "reading", token: 2, name: "b" }]);
    expect(wizardReducer(reading, READ[1] as WizardAction)).toBe(reading);
    expect(wizardReducer(wizardReducer(reading, { type: "readCancelled" }), { type: "readFailed", token: 2, code: "FILE_TIMEOUT" }).reading).toEqual({ status: "idle" });
    expect(wizardReducer(reading, { type: "readFailed", token: 2, code: "FILE_TOO_MANY_ROWS", count: 3000 }).reading).toEqual({ status: "failed", code: "FILE_TOO_MANY_ROWS", count: 3000 });
  });

  it("does not pass a step that is not finished, nor act outside its step", () => {
    const columns = play([TO_FILE, ...READ, { type: "assign", column: 1, field: null }, { type: "preview" }]);
    expect(columns.step).toBe("columns");
    expect(play([{ type: "edit", row: 2, field: "room", text: "1" }], columns)).toBe(columns);
    const unchecked = play([TO_FILE, ...READ, { type: "preview" }, { type: "confirm" }]);
    expect(unchecked.step).toBe("preview");
  });

  it("asks again only about a corrected row, and drops answers that crossed an edit", () => {
    const state = play([TO_FILE, ...READ, { type: "preview" }, ...CHECKED, { type: "edit", row: 3, field: "bed", text: "C" }]);
    expect([...state.checked.keys()]).toEqual([2]);
    expect(select.rowsToCheck(state, select.localRows(state, CONTEXT)).map((row) => row.row)).toEqual([3]);
    expect(play([{ type: "checkStarted" }, { type: "edit", row: 2, field: "bed", text: "D" }, { type: "checkProgress", checked: new Map([[2, answer(2)]]), capacity: null }], state).checked.size).toBe(0);
    expect(play([{ type: "revert", row: 3 }], state).edits).toEqual({});
  });

  it("another header or sheet starts the decisions anew", () => {
    const state = play([TO_FILE, ...READ, { type: "preview" }, { type: "exclude", rows: [2], isExcluded: true }, { type: "back" }, { type: "header", row: 1 }]);
    expect(state).toMatchObject({ headerRow: 1, choices: { excluded: new Set() } });
  });
});

describe("what is sent", () => {
  const rows = withServerCheck(prepare("residents", LIST.rows, REST_HOME), new Map([[2, answer(2, { status: "similar", code: "NAME_MATCH", field: "full_name", matchId: "p9" })], [3, answer(3, { needsStructure: true })]]));
  const none = { decisions: {}, approved: new Set<number>(), excluded: new Set<number>() };

  it("skips a similar row until the user says otherwise; errors and rows taken out stay here", () => {
    expect(rows.map((row) => row.status)).toEqual(["similar", "ready", "error"]);
    expect(toApply(rows, none).map((row) => [row.row, row.decision])).toEqual([[2, "skip"], [3, "create"]]);
    expect(toApply(rows, { ...none, decisions: { 2: "create", 4: "create" }, excluded: new Set([3]) }).map((row) => [row.row, row.decision])).toEqual([[2, "create"]]);
    expect(totalsOf(rows, { ...none, excluded: new Set([3]) })).toEqual({ create: 0, skip: 1, error: 1, left: 1 });
    expect(select.tabCounts(rows, new Set([3]))).toEqual({ ready: 0, similar: 1, exists: 0, error: 1 });
  });

  it("a manager goes only with a yes", () => {
    const staff = prepare("staff", [["E-posta", "Görev"], ["a@example.com", "Müdür"], ["b@example.com", "Bakıcı"]]);
    expect(toApply(staff, none).map((row) => row.row)).toEqual([3]);
    expect(toApply(staff, { ...none, approved: new Set([2]) }).map((row) => row.row)).toEqual([2, 3]);
  });

  it("sends the structure first, or the residents without a bed", () => {
    const state = play([TO_FILE, ...READ, { type: "preview" }, ...CHECKED]);
    const missing = select.missingOf(state, rows, { units: [], rooms: [], beds: [] } as Structure);
    if (!missing) throw new Error("no structure");
    const structure = select.structureRows(state, missing, CONTEXT);
    expect(missing.counts).toEqual({ units: 1, rooms: 1, beds: 2 });
    /* One lies there already, one more is ready; the similar row counts only once the user takes it as a new person. */
    expect(select.overCapacity(state, rows)).toBeNull();
    expect(select.overCapacity({ ...state, choices: { ...state.choices, decisions: { 2: "create" } } }, rows)).toEqual({ licensed: 2, people: 3 });
    expect(select.plannedPlaces(rows)).toEqual([{ unit: "1. Kat", room: "101", bed: "A" }, { unit: "1. Kat", room: "101", bed: "B" }]);
    const both = select.partsToSend({ ...state, isWithStructure: true }, rows, structure);
    expect(both.map((part) => [part.kind, part.rows.length])).toEqual([["structure", 2], ["residents", 2]]);
    expect(both[0]?.rows[0]?.values).toMatchObject({ unit: "1. Kat", service_type: "residential", room_capacity: 2, bed: "A" });
    const alone = select.partsToSend(state, rows, structure);
    expect(alone.map((part) => part.kind)).toEqual(["residents"]);
    expect(alone[0]?.rows[1]?.values).toEqual({ full_name: "Ece Su", external_ref: "2" });
  });
});

describe("kinds of organisation (§3)", () => {
  const all = ["structure", "residents", "patients", "contacts", "staff"] as const;
  it("orders the cards for home care, facilities and both", () => {
    expect(select.audienceOf("homeCare", null)).toBe("home");
    expect(select.audienceOf("facilityOnly", "home")).toBe("facility");
    expect(select.audienceOf("mixed", null)).toBeNull();
    expect(select.kindsFor("home", all)).toEqual(["patients", "contacts", "staff"]);
    expect(select.kindsFor("facility", all)).toEqual(["structure", "residents", "contacts", "staff"]);
    expect(select.kindsFor("facility", ["patients", "contacts", "staff"])).toEqual(["contacts", "staff"]);
  });
  it("takes the only open facility, asks when there are several, needs none at home", () => {
    const [a, b, closed] = [{ id: "a", isClosed: false }, { id: "b", isClosed: false }, { id: "c", isClosed: true }] as Facility[] as [Facility, Facility, Facility];
    expect(select.facilityFor("residents", "facility", [a, closed], null)).toEqual({ id: "a", isMissing: false });
    expect(select.facilityFor("residents", "facility", [a, b], null)).toEqual({ id: null, isMissing: true });
    expect(select.facilityFor("contacts", "facility", [a, b], "b")).toEqual({ id: "b", isMissing: false });
    expect(select.facilityFor("contacts", "home", [], null)).toEqual({ id: null, isMissing: false });
    expect(select.facilityFor("staff", "facility", [], null)).toEqual({ id: null, isMissing: false });
  });
  it("recognises a file it has seen, and tells an open import from a finished one", async () => {
    const print = await fingerprintOf(BYTES, "Sakinler", "residents", "f1");
    expect(print).toMatch(/^[0-9a-f]{64}$/);
    expect(await fingerprintOf(BYTES, "Sakinler", "structure", "f1")).not.toBe(print);
    const record = (id: string, change: Partial<ImportRecord>): ImportRecord => ({ id, kind: "residents", facilityId: "f1", status: "finished", batchKey: "b", fingerprint: print, rowTotal: 1, doneRows: 1, errorRows: 0, createdAt: "2026-12-28", createdBy: null, finishedAt: null, undoUntil: null, ...change });
    const records = [record("s", { kind: "structure" }), record("r", {}), record("o", { status: "open", batchKey: null }), record("x", { facilityId: "f2" })];
    expect(select.seenBefore(print, "residents", "f1", records)).toMatchObject({ open: { id: "o" }, finished: { id: "r" } });
  });
});

it("the result file runs nothing and holds no closed column", () => {
  const rows = prepare("residents", [["Ad Soyad", "TC", "Yakını", "Yakın Tel"], ["=HYPERLINK(\"http://x\")", "10000000146", "@SUM(A1)", "+90 532 123 45 67"], ["Ali; Can", null, null, "12"]]);
  const text = resultCsv({ kind: "residents", rows, separator: ";", results: new Map([[2, { row: 2, status: "error", code: "INTERNAL", field: null, entityId: null, matchRow: null }]]), text: ({ keys }) => keys[0] ?? "" });
  expect(text.split("\r\n")).toEqual([
    "\uFEFFresultFile.row;fields.full_name;fields.contact1_name;fields.contact1_phone;resultFile.status;resultFile.reason",
    `2;"'=HYPERLINK(""http://x"")";'@SUM(A1);'+90 532 123 45 67;resultStatus.error;rowCodes.INTERNAL`,
    '3;"Ali; Can";;12;resultStatus.notSent;rowVariants.CONTACT_NAME_REQUIRED.contact1_name rowVariants.PHONE_INVALID.contact1_phone', "",
  ]);
});
