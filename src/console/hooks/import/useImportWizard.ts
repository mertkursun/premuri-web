import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { fingerprintOf } from "../../lib/import/fingerprint";
import { missingPlaces, withoutMissingBeds, type MissingPlaces } from "../../lib/import/missingPlaces";
import { parseFile, parsePaste, type ParsedSource } from "../../lib/import/parseFile";
import { checkAll } from "../../lib/import/run";
import { totalsOf } from "../../lib/import/serverCheck";
import type { PreparedRow } from "../../lib/import/types";
import { wizardReducer, type Session, type WizardState } from "../../lib/import/wizard";
import * as select from "../../lib/import/wizardSelectors";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { checkRows, fetchImportReport } from "../../services/import";
import type { ImportReport, ImportState } from "../../services/importContract";
import { keys } from "../queryKeys";
import { useFacilityFacts, useRowContext } from "./useImportFacts";
import { useImportRun } from "./useImportRun";

const NONE: readonly PreparedRow[] = [];

/** The wizard's state, everything the screens read from it, and the calls that answer it. */
export function useImportWizard(orgId: string, server: ImportState, initial: WizardState) {
  const [state, dispatch] = useReducer(wizardReducer, initial);
  const { kind, facilityId, source, session, choices, isWithStructure, step } = state;
  const facts = useFacilityFacts(orgId, facilityId);
  const context = useRowContext(orgId, facts);
  const structure = facts.structure.data ?? null;

  /* Reading. The token tells the answer about this file from one about a file that was given up. */
  const token = useRef(0);
  const read = async (name: string, parse: () => Promise<ParsedSource>) => {
    token.current += 1;
    const mine = token.current;
    dispatch({ type: "reading", token: mine, name });
    const reply = await parse();
    if (reply.ok) dispatch({ type: "read", token: mine, source: { name, bytes: reply.bytes, sheets: reply.sheets } });
    else dispatch({ type: "readFailed", token: mine, code: reply.code, ...(reply.count === undefined ? {} : { count: reply.count }) });
  };

  /* The file again? Known only once the sheet, the kind and the facility are. */
  const sheet = source?.sheets[state.sheet]?.name ?? "";
  const [print, setPrint] = useState<{ of: string; value: string } | null>(null);
  const printKey = source && kind ? JSON.stringify([source.name, source.bytes.length, sheet, kind, facilityId]) : null;
  useEffect(() => {
    if (!source || !kind || printKey === null) return undefined;
    let isCurrent = true;
    void fingerprintOf(source.bytes, sheet, kind, facilityId).then((value) => (isCurrent ? setPrint({ of: printKey, value }) : undefined));
    return () => {
      isCurrent = false;
    };
  }, [source, sheet, kind, facilityId, printKey]);
  const seen = print && print.of === printKey && kind ? select.seenBefore(print.value, kind, facilityId, [...server.openImports, ...server.recentImports]) : { open: null, finished: null };
  const openId = seen.open?.id ?? null;
  const earlier = useQuery<ImportReport, OrgError>({ queryKey: keys.importReport(orgId, openId ?? ""), queryFn: () => orThrow(fetchImportReport(openId ?? "")), enabled: openId !== null && step === "columns" });
  const sessionFor = (): Session | undefined =>
    seen.open && earlier.data ? { batchKey: seen.open.batchKey, importIds: [seen.open.id], settled: new Map(earlier.data.rows.filter((row) => row.status !== "error").map((row) => [row.row, row])) } : undefined;

  /* The browser's verdict, without the rows that are settled; then the server's on top. */
  const { rows: sheetRows, headerRow, columns, edits, unitServices, defaultRole, checked } = state;
  const local = useMemo(
    () => (sheetRows.length === 0 ? NONE : select.localRows({ kind, rows: sheetRows, headerRow, columns, edits, unitServices, defaultRole } as WizardState, context)),
    [kind, sheetRows, headerRow, columns, edits, unitServices, defaultRole, context],
  );
  const open = useMemo(() => {
    const waiting = local.filter((row) => !session.settled.has(row.row));
    return kind === "residents" && isWithStructure === false && structure ? withoutMissingBeds(waiting, structure) : waiting;
  }, [local, session.settled, kind, isWithStructure, structure]);
  const rows = useMemo(() => select.reviewedRows({ checked } as WizardState, open), [open, checked]);
  const missing: MissingPlaces | null = useMemo(() => {
    if (kind !== "residents" || !structure || isWithStructure === false) return null;
    const found = missingPlaces(rows, structure, choices.excluded);
    return found.rows.length > 0 ? found : null;
  }, [kind, structure, isWithStructure, rows, choices.excluded]);
  const structureRows = useMemo(() => (missing ? select.structureRows({ unitServices, defaultRole } as WizardState, missing, context) : NONE), [missing, unitServices, defaultRole, context]);

  /* The check starts by itself whenever a row has no answer yet; a newer one makes the older one stop. */
  const checkToken = useRef(0);
  const isIdle = step === "preview" && state.checking.status === "idle" && facts.isReady;
  useEffect(() => {
    if (!isIdle || !kind) return;
    checkToken.current += 1;
    const mine = checkToken.current;
    const isOld = () => checkToken.current !== mine;
    const planned = kind === "residents" ? select.plannedPlaces(open) : [];
    dispatch({ type: "checkStarted" });
    void checkAll(select.rowsToCheck({ checked } as WizardState, open), (chunk) => checkRows(orgId, kind, facilityId, chunk, planned), (next, capacity) => (isOld() ? undefined : dispatch({ type: "checkProgress", checked: next, capacity })), checked, isOld)
      .then((outcome) => (isOld() ? undefined : dispatch({ type: "checkEnded", error: outcome.error })));
  }, [isIdle, kind, facilityId, orgId, open, checked]);

  const run = useImportRun(orgId, state, dispatch);
  const launch = () => run.start(select.partsToSend(state, rows, structureRows));
  return {
    state, dispatch, facts, seen, earlier, sessionFor, rows, all: local, missing, structureRows, run, launch, server, orgId,
    counts: select.tabCounts(rows, choices.excluded),
    totals: totalsOf(rows, choices),
    over: select.overCapacity(state, rows),
    readFile: (file: File) => read(file.name, () => parseFile(file)),
    readPaste: (name: string, text: string) => read(name, () => parsePaste(text)),
  };
}
export type ImportWizardModel = ReturnType<typeof useImportWizard>;
