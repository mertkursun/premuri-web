import type { CheckedRow, FacilityCapacity, ImportKind, RowDecision, RowResult } from "../../services/importContract";
import type { OrgError } from "../../services/errors";
import type { ServiceType } from "../../types/facility";
import { assignColumn, confirmSuggestions, findHeaderRow, mapColumns, mappingIssues, withoutLocked } from "./mapColumns";
import type { StaffRole } from "./normalize";
import type { Choices } from "./serverCheck";
import type { ColumnMatch, Field, FileErrorCode, SheetTable } from "./types";
import type { Edits } from "./validateRow";

/**
 * The wizard as a pure state machine: `kind → file → columns → preview → confirm → run → result`. It calls nothing and
 * reads no clock; ids and answers come in with the actions. An action that does not belong to the step changes nothing.
 * File contents live here and nowhere else: closing the page forgets them.
 */
export const STEPS = ["kind", "file", "columns", "preview", "confirm", "run", "result"] as const;
export type Step = (typeof STEPS)[number];
/** Whom the list is about; decides the words (`person.home` / `person.facility`), not the rail. */
export type Audience = "home" | "facility";

export interface Source { name: string; bytes: Uint8Array; sheets: readonly SheetTable[] }
export type Reading = { status: "idle" } | { status: "reading"; token: number; name: string } | { status: "failed"; code: FileErrorCode; count?: number };
export type Checking = { status: "idle" | "running" | "done" } | { status: "failed"; error: OrgError };
/** One list may be two imports: the structure first, then the people (§3). Each keeps its key for every retry. */
export interface RunPart { kind: ImportKind; clientKey: string; importId: string | null; results: ReadonlyMap<number, RowResult>; total: number; done: number; isFinished: boolean }
export interface RunState {
  batchKey: string;
  parts: readonly RunPart[];
  status: "running" | "stopped" | "done";
  error: OrgError | null;
  /** The structure came out with gaps: this many people would get no bed. The user decides before they are sent. */
  bedless: number | null;
}
/** What earlier imports of this file settled: those rows are not looked at again, and the undo takes all of it back together. */
export interface Session { batchKey: string | null; importIds: readonly string[]; settled: ReadonlyMap<number, RowResult> }

export interface WizardState {
  step: Step;
  audience: Audience | null;
  kind: ImportKind | null;
  facilityId: string | null;
  reading: Reading;
  source: Source | null;
  sheet: number;
  /** Index into the rows of the sheet; null = the user has not pointed at it yet. */
  headerRow: number | null;
  columns: readonly ColumnMatch[];
  /** The rows of the preview: the sheet without its locked columns. */
  rows: SheetTable["rows"];
  edits: Edits;
  choices: Choices;
  unitServices: Readonly<Record<string, ServiceType>>;
  defaultRole: StaffRole;
  checking: Checking;
  checked: ReadonlyMap<number, CheckedRow>;
  capacity: FacilityCapacity | null;
  /** "Create these first" was accepted (true) or refused (false); null = not answered yet. */
  isWithStructure: boolean | null;
  isAuthorised: boolean;
  run: RunState | null;
  session: Session;
}

const NO_CHOICES: Choices = { decisions: {}, approved: new Set(), excluded: new Set() };
const NO_SESSION: Session = { batchKey: null, importIds: [], settled: new Map() };
const REVIEW = { edits: {}, choices: NO_CHOICES, unitServices: {}, checking: { status: "idle" }, checked: new Map(), capacity: null, isWithStructure: null, isAuthorised: false, run: null, session: NO_SESSION } satisfies Partial<WizardState>;
const FILE = { ...REVIEW, reading: { status: "idle" }, source: null, sheet: 0, headerRow: null, columns: [], rows: [] } satisfies Partial<WizardState>;
export const INITIAL: WizardState = { step: "kind", audience: null, kind: null, facilityId: null, defaultRole: "caregiver", ...FILE };

export type WizardAction =
  | { type: "audience"; audience: Audience }
  | { type: "facility"; facilityId: string }
  | { type: "kind"; kind: ImportKind; audience: Audience; facilityId: string | null }
  | { type: "reading"; token: number; name: string }
  | { type: "read"; token: number; source: Source }
  | { type: "readFailed"; token: number; code: FileErrorCode; count?: number }
  | { type: "readCancelled" }
  /** The file read before is still here: go on with it. */
  | { type: "toColumns" }
  | { type: "sheet"; index: number }
  | { type: "header"; row: number }
  | { type: "assign"; column: number; field: Field | null }
  | { type: "confirmSuggestions" }
  | { type: "preview"; session?: Session }
  | { type: "edit"; row: number; field: Field; text: string }
  | { type: "blank"; rows: readonly number[]; field: Field }
  | { type: "revert"; row: number }
  | { type: "decide"; rows: readonly number[]; decision: RowDecision }
  | { type: "approve"; row: number; isApproved: boolean }
  | { type: "exclude"; rows: readonly number[]; isExcluded: boolean }
  | { type: "unitService"; unit: string; service: ServiceType }
  | { type: "defaultRole"; role: StaffRole }
  | { type: "withStructure"; isOn: boolean }
  /** The answer about the structure is taken back; it is asked again. */
  | { type: "structureOpen" }
  /** After a failed check: the rows that have no answer yet. `recheckAll`: something changed on the server. */
  | { type: "recheck" }
  | { type: "recheckAll" }
  | { type: "checkStarted" }
  | { type: "checkProgress"; checked: ReadonlyMap<number, CheckedRow>; capacity: FacilityCapacity | null }
  | { type: "checkEnded"; error: OrgError | null }
  | { type: "confirm" }
  | { type: "authorise"; isOn: boolean }
  | { type: "run"; batchKey: string; parts: readonly { kind: ImportKind; clientKey: string; total: number }[] }
  | { type: "resume" }
  | { type: "progress"; part: number; importId: string; results: ReadonlyMap<number, RowResult>; done: number }
  | { type: "partEnded"; part: number; isFinished: boolean; error: OrgError | null; bedless?: number }
  /** Back to the preview with the rows that did not make it. */
  | { type: "fix" }
  | { type: "showResult" }
  | { type: "back" }
  /** A finished step in the step list. */
  | { type: "goBack"; to: Step }
  | { type: "reset" };

/** The sheet with its first mapping. Everything decided about another sheet or header is dropped. */
function openSheet(state: WizardState, index: number, header?: number): WizardState {
  const rows = state.source?.sheets[index]?.rows;
  if (!rows || !state.kind || (header !== undefined && !rows[header])) return state;
  const headerRow = header ?? findHeaderRow(state.kind, rows);
  return { ...state, ...REVIEW, sheet: index, headerRow, rows: [], columns: headerRow === null ? [] : mapColumns(state.kind, rows, headerRow) };
}
const firstUsable = (source: Source): number => Math.max(0, source.sheets.findIndex((sheet) => sheet.issue === null));

const without = <T>(map: ReadonlyMap<number, T>, rows: readonly number[]): ReadonlyMap<number, T> => new Map([...map].filter(([row]) => !rows.includes(row)));
/** A changed row is asked about again; what was said of the others stands. */
const recheck = (state: WizardState, rows: readonly number[]): WizardState => ({ ...state, checked: without(state.checked, rows), checking: { status: "idle" } });
const toggled = (set: ReadonlySet<number>, rows: readonly number[], isIn: boolean): ReadonlySet<number> => new Set(isIn ? [...set, ...rows] : [...set].filter((row) => !rows.includes(row)));

function fileStep(state: WizardState, action: WizardAction): WizardState {
  const isCurrent = "token" in action && state.reading.status === "reading" && state.reading.token === action.token;
  switch (action.type) {
    case "reading": return { ...state, ...FILE, reading: { status: "reading", token: action.token, name: action.name } };
    /* An answer about a file that was given up, or replaced by another one, is late and means nothing. */
    case "read": return isCurrent ? openSheet({ ...state, step: "columns", reading: { status: "idle" }, source: action.source }, firstUsable(action.source)) : state;
    case "readFailed": return isCurrent ? { ...state, reading: { status: "failed", code: action.code, ...(action.count === undefined ? {} : { count: action.count }) } } : state;
    case "readCancelled": return { ...state, reading: { status: "idle" } };
    case "toColumns": return state.source ? { ...state, step: "columns", reading: { status: "idle" } } : state;
    case "back": return { ...state, step: "kind", reading: { status: "idle" } };
    default: return state;
  }
}

function columnsStep(state: WizardState, action: WizardAction): WizardState {
  const { kind, headerRow } = state;
  switch (action.type) {
    case "sheet": return openSheet(state, action.index);
    case "header": return openSheet(state, state.sheet, action.row);
    case "assign": return kind ? { ...state, ...REVIEW, columns: assignColumn(kind, state.columns, action.column, action.field) } : state;
    case "confirmSuggestions": return { ...state, columns: confirmSuggestions(state.columns) };
    case "preview": {
      const rows = state.source?.sheets[state.sheet]?.rows;
      if (!kind || !rows || headerRow === null || mappingIssues(kind, state.columns).length > 0) return state;
      return { ...state, step: "preview", rows: withoutLocked(rows, state.columns, headerRow), session: action.session ?? state.session };
    }
    case "defaultRole": return { ...state, ...REVIEW, defaultRole: action.role };
    case "back": return { ...state, step: "file" };
    default: return state;
  }
}

function previewStep(state: WizardState, action: WizardAction): WizardState {
  const { choices, edits } = state;
  switch (action.type) {
    case "edit": return recheck({ ...state, edits: { ...edits, [action.row]: { ...edits[action.row], [action.field]: action.text } } }, [action.row]);
    case "blank": return recheck({ ...state, edits: { ...edits, ...Object.fromEntries(action.rows.map((row) => [row, { ...edits[row], [action.field]: "" }])) } }, action.rows);
    case "revert": return recheck({ ...state, edits: Object.fromEntries(Object.entries(edits).filter(([row]) => Number(row) !== action.row)) }, [action.row]);
    case "decide": return { ...state, choices: { ...choices, decisions: { ...choices.decisions, ...Object.fromEntries(action.rows.map((row) => [row, action.decision])) } } };
    case "approve": return { ...state, choices: { ...choices, approved: toggled(choices.approved, [action.row], action.isApproved) } };
    case "exclude": return { ...state, choices: { ...choices, excluded: toggled(choices.excluded, action.rows, action.isExcluded) } };
    case "unitService": return { ...state, unitServices: { ...state.unitServices, [action.unit]: action.service }, checked: new Map(), checking: { status: "idle" } };
    /* Without the structure a row loses its bed, so everything is asked again. */
    case "withStructure": return { ...state, isWithStructure: action.isOn, checked: new Map(), checking: { status: "idle" } };
    case "structureOpen": return { ...state, isWithStructure: null, checked: new Map(), checking: { status: "idle" } };
    case "recheck": return { ...state, checking: { status: "idle" } };
    case "recheckAll": return { ...state, checked: new Map(), capacity: null, checking: { status: "idle" } };
    case "checkStarted": return { ...state, checking: { status: "running" } };
    /* An edit made meanwhile turned the check idle: its answers may be about the old text. */
    case "checkProgress": return state.checking.status === "running" ? { ...state, checked: action.checked, capacity: action.capacity ?? state.capacity } : state;
    case "checkEnded": return state.checking.status === "running" ? { ...state, checking: action.error ? { status: "failed", error: action.error } : { status: "done" } } : state;
    case "confirm": return state.checking.status === "done" ? { ...state, step: "confirm", isAuthorised: false } : state;
    /* While correcting what an import left out, the way back is its result. */
    case "back": return { ...state, step: state.run ? "result" : "columns", checking: { status: "idle" } };
    default: return state;
  }
}

function confirmStep(state: WizardState, action: WizardAction): WizardState {
  switch (action.type) {
    case "authorise": return { ...state, isAuthorised: action.isOn };
    case "run": {
      const isReady = state.isAuthorised && action.parts.length > 0 && action.parts.every((part) => part.total > 0);
      if (!isReady) return state;
      const parts = action.parts.map((part): RunPart => ({ ...part, importId: null, results: new Map(), done: 0, isFinished: false }));
      return { ...state, step: "run", run: { batchKey: action.batchKey, parts, status: "running", error: null, bedless: null } };
    }
    case "back": return { ...state, step: "preview" };
    default: return state;
  }
}

/** What is settled once the current run is counted in. */
export function sessionAfter({ kind, run, session }: Pick<WizardState, "kind" | "run" | "session">): Session {
  if (!run) return session;
  const own = run.parts.filter((part) => part.kind === kind).flatMap((part) => [...part.results].filter(([, result]) => result.status !== "error"));
  const ids = run.parts.flatMap((part) => part.importId ?? []);
  return { batchKey: run.batchKey, importIds: [...new Set([...session.importIds, ...ids])], settled: new Map([...session.settled, ...own]) };
}

/** No way back from here: rows have been written. */
function runStep(state: WizardState, action: WizardAction): WizardState {
  const { run } = state;
  if (!run) return state;
  const withPart = (index: number, change: Partial<RunPart>) => run.parts.map((part, at) => (at === index ? { ...part, ...change } : part));
  switch (action.type) {
    case "progress": return { ...state, run: { ...run, parts: withPart(action.part, { importId: action.importId, results: action.results, done: action.done }) } };
    case "partEnded": {
      const parts = withPart(action.part, { isFinished: action.isFinished });
      if (parts.every((part) => part.isFinished)) return { ...state, step: "result", run: { ...run, parts, status: "done", error: null } };
      const bedless = action.bedless ?? null;
      return { ...state, run: { ...run, parts, status: action.isFinished && bedless === null ? "running" : "stopped", error: action.error, bedless } };
    }
    case "resume": return run.status === "stopped" ? { ...state, step: "run", run: { ...run, status: "running", error: null, bedless: null } } : state;
    case "fix": return state.step === "result" ? { ...state, step: "preview", session: sessionAfter(state), checked: new Map(), checking: { status: "idle" }, isWithStructure: null, isAuthorised: false } : state;
    case "showResult": return run.status === "stopped" ? { ...state, step: "result" } : state;
    default: return state;
  }
}

/** The same list again keeps the file and what was decided about it; another list starts anew. */
function chooseKind(state: WizardState, { kind, audience, facilityId }: Extract<WizardAction, { type: "kind" }>): WizardState {
  const isSame = state.kind === kind && state.audience === audience && state.facilityId === facilityId;
  return isSame ? { ...state, step: "file" } : { ...INITIAL, step: "file", kind, audience, facilityId };
}

/** Step by step, so that every rule about going back holds here too. */
function goBack(state: WizardState, to: Step): WizardState {
  if (STEPS.indexOf(state.step) <= STEPS.indexOf(to)) return state;
  const before = wizardReducer(state, { type: "back" });
  return before === state || STEPS.indexOf(before.step) > STEPS.indexOf(state.step) ? before : goBack(before, to);
}

export function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  if (action.type === "reset") return INITIAL;
  if (action.type === "goBack") return goBack(state, action.to);
  switch (state.step) {
    case "kind":
      if (action.type === "audience") return action.audience === state.audience ? state : { ...INITIAL, audience: action.audience };
      /* A file that was read belongs to the facility it was read for. */
      if (action.type === "facility") return action.facilityId === state.facilityId ? state : { ...INITIAL, audience: state.audience, facilityId: action.facilityId };
      return action.type === "kind" ? chooseKind(state, action) : state;
    case "file": return fileStep(state, action);
    case "columns": return columnsStep(state, action);
    case "preview": return previewStep(state, action);
    case "confirm": return confirmStep(state, action);
    case "run":
    case "result": return runStep(state, action);
  }
}
