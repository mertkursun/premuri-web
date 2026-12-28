import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../i18n/locales/en/consoleImport.json";
import tr from "../../i18n/locales/tr/consoleImport.json";
import { fileErrorText, issueText } from "../lib/import/issueText";
import { MAP_HINTS } from "../lib/import/mapColumns";
import { FIELDS, FILE_ERRORS, LOCK_REASONS } from "../lib/import/types";
import { IMPORT_KINDS, IMPORT_ROW_CODES, IMPORT_WARNINGS, RESULT_STATUSES, type StartArgs, type WireRow } from "../services/importContract";
import { createFake, DbError } from "./fakeSupabase";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const service = await import("../services/import");
const contacts = await import("../services/patientContacts");
beforeEach(() => {
  fake = createFake();
});

const SUMMARY = { import_id: "i1", kind: "residents", facility_id: "f1", status: "open", batch_key: null, fingerprint: "ab", row_total: 60, done_rows: 40, error_rows: 2, counts: {}, created_at: "2026-12-28T10:00:00Z", finished_at: null, undo_until: null, created_by_name: "Ada" };
const STATE = { is_open: true, can_import: true, is_demo: false, blocked_by: null, kinds: ["patients", "contacts", "staff"], max_rows: 2000, daily_left: 5000, seats: { limit: 20, used: 3 }, open_imports: [SUMMARY], recent_imports: [] };
const ROWS: WireRow[] = [{ row: 2, decision: "create", values: { full_name: "Ali Can" } }, { row: 3, decision: "skip", values: { full_name: "Ece Su" } }];
const failed = (code: string) => ({ ok: false, error: expect.objectContaining({ code }) });

describe("import services", () => {
  it("reads the state; a closed switch and a server without the import are simply off", async () => {
    fake.state.rpcs.org_import_state = () => STATE;
    expect(await service.fetchImportState("o")).toMatchObject({ ok: true, data: { canImport: true, openImports: [{ id: "i1", doneRows: 40, fingerprint: "ab", createdBy: "Ada" }] } });
    for (const error of [new DbError("IMPORT_DISABLED"), new DbError("no function", "PGRST202")]) {
      fake.state.rpcs.org_import_state = () => { throw error; };
      expect(await service.fetchImportState("o")).toMatchObject({ ok: true, data: { isOpen: false, canImport: false } });
    }
    fake.state.rpcs.org_import_state = () => { throw new DbError("NOT_ALLOWED", "42501"); };
    expect(await service.fetchImportState("o")).toEqual(failed("NOT_ALLOWED"));
  });

  it("sends the names and arguments of plan §7", async () => {
    const args: StartArgs = { orgId: "o", kind: "residents", facilityId: "f", rowTotal: 2, fingerprint: "ab", clientKey: "k", batchKey: "b" };
    fake.state.rpcs.org_import_check = () => ({ rows: ROWS.map(({ row }) => ({ row, status: "ready", code: null, field: null, warnings: ["NO_BED"], match_id: null })), missing_structure: { units: [{ unit: "1. Kat" }], rooms: [], beds: [{ unit: "1. Kat", room: "101", bed: "A" }] }, capacity: null });
    fake.state.rpcs.org_import_start = () => ({ import_id: "i1", is_resumed: false, done_rows: [], finished_before: null });
    fake.state.rpcs.org_import_apply = () => ({ rows: ROWS.map(({ row }) => ({ row, status: "created", code: null, entity_id: "e" })), counts: { created: 2 } });
    fake.state.rpcs.org_import_finish = () => ({ counts: { created: 2 } });
    fake.state.rpcs.org_import_undo = () => ({ removed: { patient: 1 }, kept: [{ row: 3, entity: "patient", code: "TOUCHED" }], is_done: true });
    fake.state.rpcs.org_import_staff_sync = () => ({ sent: 2, draft: 1 });
    expect(await service.checkRows("o", "residents", "f", ROWS)).toMatchObject({ ok: true, data: { missing: { units: [{ unit: "1. Kat" }], rooms: [], beds: [{ unit: "1. Kat", room: "101", bed: "A" }] }, capacity: null } });
    await service.startImport(args);
    expect(await service.applyRows("i1", ROWS)).toMatchObject({ ok: true, data: { counts: { created: 2 } } });
    expect(await service.finishImport("i1")).toEqual({ ok: true, data: { created: 2 } });
    expect(await service.undoImport("i1", true)).toEqual({ ok: true, data: { removed: { patient: 1 }, kept: [{ row: 3, entity: "patient", code: "TOUCHED" }], isDone: true } });
    expect(await service.syncStaffDrafts("i1")).toEqual({ ok: true, data: { sent: 2, draft: 1 } });
    const start = { p_org_id: "o", p_kind: "residents", p_facility_id: "f", p_row_total: 2, p_fingerprint: "ab", p_client_key: "k", p_batch_key: "b" };
    expect(fake.state.calls).toEqual([
      { name: "org_import_check", args: { p_org_id: "o", p_kind: "residents", p_facility_id: "f", p_rows: ROWS, p_planned: [] } },
      { name: "org_import_start", args: start },
      { name: "org_import_apply", args: { p_import_id: "i1", p_rows: ROWS } }, { name: "org_import_finish", args: { p_import_id: "i1" } },
      { name: "org_import_undo", args: { p_import_id: "i1", p_dry_run: true, p_with_batch: true } }, { name: "org_import_staff_sync", args: { p_import_id: "i1" } },
    ]);
  });

  it("reads what the check adds: ready after the structure, licence and beds", async () => {
    fake.state.rpcs.org_import_check = () => ({ rows: [{ row: 2, status: "ready_after_structure", needs_structure: true, match_row: null }, { row: 3, status: "error", code: "SOMETHING_NEW", match_row: 2 }], missing_structure: { units: [], rooms: [], beds: [] }, capacity: { licensed_capacity: 60, in_use: 48, would_use: 49, bed_count: 50 } });
    expect(await service.checkRows("o", "residents", "f", ROWS)).toMatchObject({ data: { capacity: { licensed: 60, inUse: 48, adds: 1 }, rows: [{ status: "ready", needsStructure: true }, { status: "error", code: "UNKNOWN", matchRow: 2 }] } });
  });

  it.each([
    ["no rows", { counts: {} }], ["a row without an answer", { rows: [{ row: 2, status: "created" }], counts: {} }], ["an unknown outcome", { rows: [{ row: 2, status: "created" }, { row: 3, status: "maybe" }], counts: {} }], ["nothing", null],
  ])("an answer with %s is a failure", async (_name, reply) => {
    fake.state.rpcs.org_import_apply = () => reply;
    expect(await service.applyRows("i1", ROWS)).toEqual(failed("UNKNOWN"));
  });

  it("reads the report and the drafts", async () => {
    fake.state.rpcs.org_import_report = () => ({ import: SUMMARY, rows: [{ row: 2, status: "created", code: null }], todo: { consent_missing: [{ org_patient_id: "p1", row: 2, display_name: "Ali Can" }], no_bed: [], no_contact: [], profile_review: 3, drafts: 0 } });
    expect(await service.fetchImportReport("i1")).toMatchObject({ ok: true, data: { todo: { consentMissing: [{ orgPatientId: "p1", row: 2, name: "Ali Can" }], noBed: [], profileReview: 3 } } });
    fake.state.tables.org_import_staff_drafts = [{ id: "d1", import_id: "i1", email: "a@example.com", role: "caregiver", status: "draft", row_no: 2 }, { id: "d2", import_id: "i1", email: "b@example.com", role: "manager", status: "sent", row_no: 3 }];
    expect(await service.fetchStaffDrafts("i1")).toMatchObject({ ok: true, data: [{ id: "d1", role: "caregiver" }] });
  });
});

describe("relatives an organisation wrote down", () => {
  it("lists, saves and deletes; the server's refusal has a code", async () => {
    fake.state.tables.org_patient_contacts = [{ id: "c1", org_patient_id: "p1", full_name: "Ali Kaya", relation: null, phone: "+905321234567", is_primary: true }];
    fake.state.rpcs.org_patient_contact_save = () => ({ contact_id: "c2" });
    fake.state.rpcs.org_patient_contact_delete = () => null;
    expect(await contacts.fetchPatientContacts("p1")).toMatchObject({ ok: true, data: [{ id: "c1", isPrimary: true }] });
    expect(await contacts.savePatientContact("p1", { id: null, fullName: "Ece Kaya", relation: "Kızı", phone: null, isPrimary: false })).toEqual({ ok: true, data: "c2" });
    expect(fake.state.calls.at(-1)).toEqual({ name: "org_patient_contact_save", args: { p_org_patient_id: "p1", p_contact_id: null, p_full_name: "Ece Kaya", p_relation: "Kızı", p_phone: null, p_is_primary: false } });
    expect(await contacts.deletePatientContact("c1")).toEqual({ ok: true, data: true });
    fake.state.rpcs.org_patient_contact_save = () => { throw new DbError("CONTACT_USE_RESIDENT"); };
    expect(await contacts.savePatientContact("p1", { id: null, fullName: "x", relation: null, phone: null, isPrimary: false })).toEqual(failed("CONTACT_USE_RESIDENT"));
  });
});

type Tree = { [key: string]: string | Tree };
const keys = (tree: Tree, prefix = ""): string[] => Object.entries(tree).flatMap(([key, value]) => (typeof value === "string" ? [`${prefix}${key}`] : keys(value, `${prefix}${key}.`)));
const placeholders = (tree: Tree, key: string) => String(key.split(".").reduce<string | Tree>((node, part) => (node as Tree)[part] ?? "", tree)).match(/\{\{\w+\}\}/g)?.sort() ?? [];

describe("texts of the import", () => {
  it.each([["tr", tr], ["en", en]] as const)("%s says something for every code, field and state", (_lang, texts) => {
    expect(Object.keys(texts.rowCodes).sort()).toEqual([...IMPORT_ROW_CODES, "UNKNOWN"].sort());
    expect(Object.keys(texts.warnings).sort()).toEqual([...IMPORT_WARNINGS].sort());
    expect(Object.keys(texts.fileErrors).sort()).toEqual([...FILE_ERRORS].sort());
    expect(Object.keys(texts.locks).sort()).toEqual([...LOCK_REASONS].sort());
    expect(Object.keys(texts.mapHints).sort()).toEqual([...MAP_HINTS].sort());
    expect(Object.keys(texts.kinds).sort()).toEqual([...IMPORT_KINDS].sort());
    expect(Object.keys(texts.resultStatus).sort()).toEqual([...RESULT_STATUSES, "notSent"].sort());
    expect(Object.keys(texts.fields).sort()).toEqual([...new Set(IMPORT_KINDS.flatMap((kind) => FIELDS[kind]))].sort());
    expect(Object.values(texts.rowCodes).every((text) => text.length > 10)).toBe(true);
  });
  it("has the same keys and the same gaps in both languages", () => {
    expect(keys(en).sort()).toEqual(keys(tr).sort());
    for (const key of keys(tr)) expect([key, placeholders(en, key)]).toEqual([key, placeholders(tr, key)]);
  });
  it("picks the most telling text first", () => {
    expect(issueText({ code: "DUPLICATE_IN_FILE", field: "bed", otherRow: 4 })).toEqual({ keys: ["rowVariants.DUPLICATE_IN_FILE.bed", "rowCodes.DUPLICATE_IN_FILE", "rowCodes.UNKNOWN"], values: { row: 4 } });
    expect(issueText({ code: "DUPLICATE_IN_FILE", field: "bed" }).keys[0]).toBe("rowCodes.DUPLICATE_IN_FILE");
    expect(issueText({ code: "NAME_TOO_LONG", field: "contact2_relation" }).keys[0]).toBe("rowVariants.NAME_TOO_LONG.relation");
    expect(issueText({ code: "PHONE_INVALID", field: "phone", hint: "PHONE_SHORTENED" }).keys[0]).toBe("rowVariants.PHONE_INVALID.PHONE_SHORTENED");
    expect(fileErrorText("FILE_TOO_LARGE", 7.25 * 1024 * 1024, "tr").values).toEqual({ size: "7,3" });
    expect(fileErrorText("FILE_TOO_MANY_ROWS", 3000, "en").values).toEqual({ count: "3,000" });
  });
});

describe("what the import must never do", () => {
  const sources = import.meta.glob<string>(["../lib/import/*.ts", "../services/import*.ts", "../services/patientContacts.ts"], { query: "?raw", import: "default", eager: true });
  const matching = (pattern: RegExp) => Object.entries(sources).filter(([, source]) => pattern.test(source)).map(([file]) => file.split("/").at(-1));

  it("logs nothing and stores nothing in the browser", () => {
    expect(Object.keys(sources).length).toBeGreaterThan(20);
    expect(matching(/console\.\w+\(|localStorage|sessionStorage|indexedDB|\bfetch\(/)).toEqual([]);
  });
  it("lets only the worker touch the spreadsheet reader, and starts it from the site's own address", () => {
    expect(matching(/from "read-excel-file/)).toEqual(["readTable.ts"]);
    expect(matching(/from "fflate"/)).toEqual(["zipGuard.ts"]);
    expect(matching(/^import .*"\.\/readTable"/m)).toEqual(["parse.worker.ts"]);
    expect(matching(/^import (?!type).*"\.\/(zipGuard|parse\.worker)"/m)).toEqual(["readTable.ts"]);
    expect(matching(/new Worker\(new URL\("\.\/parse\.worker\.ts", import\.meta\.url\), \{ type: "module" \}\)/)).toEqual(["parseFile.ts"]);
  });
});
