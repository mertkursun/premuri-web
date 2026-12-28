import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useImportText } from "../../hooks/import/useImportText";
import type { ImportWizardModel } from "../../hooks/import/useImportWizard";
import { showFlash } from "../../hooks/flash";
import { useMedia } from "../../../hooks/useMedia";
import { defaultSeparator } from "../../lib/csv";
import { downloadCsv } from "../../lib/download";
import { bulkGroups, firstTab, isManagerRow, TABS } from "../../lib/import/previewModel";
import { resultCsv } from "../../lib/import/resultCsv";
import type { RowStatus } from "../../services/importContract";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { Segment } from "../ui/Segment";
import { SelectionBar } from "../ui/SelectionBar";
import { MissingStructure } from "./MissingStructure";
import { PreviewTable } from "./PreviewTable";
import { StepHead } from "./StepHead";

const NO_ROWS: ReadonlySet<number> = new Set();

/** Step 4: every row with what is wrong with it. Rows with an error stay out; they do not stop the others. */
export function PreviewStep({ wizard, onBack }: { wizard: ImportWizardModel; onBack: () => void }) {
  const { tx, say, reason, failure, lang } = useImportText();
  const { state, dispatch, rows, counts, totals, missing, structureRows, over } = wizard;
  const { checking, choices, isWithStructure } = state;
  const kind = state.kind ?? "residents";
  const isNarrow = useMedia("(max-width: 640px)");
  const [tab, setTab] = useState<RowStatus | null>(null);
  /* Corrected rows keep their place until another tab is opened, so the focus is never lost. */
  const [held, setHeld] = useState<ReadonlySet<number>>(NO_ROWS);
  const [problem, setProblem] = useState<string | null>(null);
  const [isWaiting, setIsWaiting] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const isDone = checking.status === "done";
  const shownTab = tab ?? firstTab(counts);
  /* The first answer decides the tab; later corrections do not move the person to another one. */
  if (isDone && tab === null) setTab(shownTab);

  const here = useMemo(() => rows.filter((row) => !choices.excluded.has(row.row) && (row.status === shownTab || held.has(row.row))), [rows, choices.excluded, shownTab, held]);
  const managers = useMemo(() => (kind === "staff" && shownTab === "ready" ? here.filter(isManagerRow) : []), [kind, shownTab, here]);
  const listed = useMemo(() => (managers.length > 0 ? here.filter((row) => !isManagerRow(row)) : here), [here, managers.length]);
  const groups = useMemo(() => (shownTab === "error" ? bulkGroups(kind, here.filter((row) => row.status === "error")) : []), [kind, shownTab, here]);

  const hold = (row: number) => {
    setTab(shownTab);
    setHeld((current) => new Set([...current, row]));
    setProblem(null);
  };
  const exclude = (row: number) => {
    dispatch({ type: "exclude", rows: [row], isExcluded: true });
    /* The row is gone from the list; the focus goes to the list, not to nowhere. */
    body.current?.querySelector<HTMLElement>("[data-list]")?.focus();
    showFlash(tx("preview.removed", { row }), { label: tx("preview.restore"), onAction: () => dispatch({ type: "exclude", rows: [row], isExcluded: false }) });
  };
  const openTab = (next: RowStatus) => {
    setTab(next);
    setHeld(NO_ROWS);
  };

  const isNothing = totals.create === 0;
  const openService = structureRows.some((row) => row.issues.some((issue) => issue.field === "service_type"));
  const next = () => {
    if (checking.status === "failed") {
      setProblem(tx("preview.checkFirst"));
      body.current?.querySelector<HTMLElement>("[data-retry]")?.focus();
    } else if (!isDone) {
      setIsWaiting(true);
    } else if (isWithStructure && openService) {
      setProblem(tx("structure.serviceFirst"));
      body.current?.querySelector<HTMLElement>("[data-open-service] button")?.focus();
    } else if (isWithStructure === null && (missing || over)) {
      setProblem(tx("structure.answerFirst"));
      body.current?.querySelector<HTMLElement>("[data-structure] button")?.focus();
    } else if (isNothing) {
      setProblem(tx(managers.length > 0 ? "preview.approveFirst" : counts.error === rows.length ? "preview.allError" : "preview.nothing"));
      if (counts.error > 0) openTab("error");
    } else {
      dispatch({ type: "confirm" });
    }
  };
  /* "Next" pressed while the check was running: it goes on by itself, unless something needs an answer. */
  const goOn = useEffectEvent(() => {
    setIsWaiting(false);
    next();
  });
  const isAnswered = isWaiting && (isDone || checking.status === "failed");
  useEffect(() => {
    if (isAnswered) goOn();
  }, [isAnswered]);

  const errorCsv = () => downloadCsv(`${tx("resultFile.name")}.csv`, resultCsv({ kind, rows, results: new Map(), separator: defaultSeparator(lang), text: say }));
  const isDemoRefused = checking.status === "failed" && checking.error.code === "ORG_DEMO_READ_ONLY";
  const left = totals.error + totals.left;
  return (
    <div className="pc-stack" ref={body}>
      <StepHead title={tx("preview.title", { count: rows.length })} lead={tx("preview.lead")} />
      {checking.status === "running" || checking.status === "idle" ? <p className="pc-caption pc-num" role="status">{tx("preview.checking", { total: rows.length, done: Math.min(state.checked.size, rows.length) })}</p> : null}
      {isDemoRefused ? <Notice tone="info">{tx("demo.notice")}</Notice> : checking.status === "failed" ? <Notice tone="error" action={<Button variant="outline" size="sm" data-retry="" onClick={() => { setProblem(null); dispatch({ type: "recheck" }); }}>{tx("nav.retry")}</Button>}>{failure(checking.error)} {tx("preview.kept")}</Notice> : null}
      {isDone && rows.length > 0 && counts.error === rows.length ? <Notice tone="error" action={<Button variant="outline" size="sm" onClick={onBack}>{tx("preview.toColumns")}</Button>}>{tx("preview.allError")}</Notice> : null}
      {isDone && rows.length > 0 && counts.ready === rows.length ? <Notice tone="success">{tx("preview.allReady")}</Notice> : null}
      <MissingStructure wizard={wizard} />
      <div className="pc-pagebar">
        <Segment<RowStatus>
          label={tx("preview.tabsLabel")}
          value={shownTab}
          options={TABS.map((id) => ({ value: id, label: tx(`preview.tabs.${id}`), count: counts[id], spokenLabel: tx("preview.tabSpoken", { tab: tx(`preview.tabs.${id}`), rows: tx("count.rows", { count: counts[id] }) }) }))}
          onChange={openTab}
        />
        <Button variant="ghost" size="sm" onClick={errorCsv}>{tx("preview.csv")}</Button>
      </div>
      {choices.excluded.size > 0 ? <p className="pc-actions pc-caption pc-num">{tx("preview.excluded", { count: choices.excluded.size })}<Button variant="ghost" size="sm" onClick={() => dispatch({ type: "exclude", rows: [...choices.excluded], isExcluded: false })}>{tx("preview.restoreAll")}</Button></p> : null}
      {groups.map((group) => (
        <div key={`${group.issue.code}-${group.field}`} className="pc-imp-bulk">
          <p className="pc-num">{tx("preview.bulk", { count: group.rows.length, field: tx(`fields.${group.field}`) })}</p>
          <Button variant="soft" size="sm" aria-label={tx("preview.clearAllNamed", { field: tx(`fields.${group.field}`) })} onClick={() => { group.rows.forEach(hold); dispatch({ type: "blank", rows: group.rows, field: group.field }); }}>{tx("preview.clearAll")}</Button>
        </div>
      ))}
      {shownTab === "similar" && here.length > 1 ? (
        <div className="pc-actions">
          <Button variant="outline" size="sm" onClick={() => dispatch({ type: "decide", rows: here.map((row) => row.row), decision: "skip" })}>{tx("preview.skipAll")}</Button>
          <Button variant="outline" size="sm" onClick={() => dispatch({ type: "decide", rows: here.map((row) => row.row), decision: "create" })}>{tx("preview.createAll")}</Button>
        </div>
      ) : null}
      {managers.length > 0 ? (
        <fieldset className="pc-card pc-block pc-fieldset">
          <legend className="pc-sr">{tx("preview.managers", { count: managers.length })}</legend>
          <p className="pc-subtitle pc-num" aria-hidden="true">{tx("preview.managers", { count: managers.length })}</p>
          <p className="pc-caption">{tx("preview.managersWhy")}</p>
          {managers.map((row) => (
            <div key={row.row} className="pc-check">
              <input id={`import-manager-${row.row}`} type="checkbox" checked={choices.approved.has(row.row)} onChange={(event) => { setProblem(null); dispatch({ type: "approve", row: row.row, isApproved: event.target.checked }); }} />
              <label htmlFor={`import-manager-${row.row}`}>{[row.raw.full_name, row.raw.email].filter(Boolean).join(" · ")}</label>
            </div>
          ))}
        </fieldset>
      ) : null}
      <PreviewTable key={shownTab} kind={kind} tab={shownTab} rows={listed} edits={state.edits} choices={choices} isNarrow={isNarrow} isEmptyShown={managers.length === 0} reason={reason} dispatch={dispatch} onEdited={hold} onExclude={exclude} />
      <SelectionBar summary={isWaiting ? tx("preview.waiting") : left + totals.skip > 0 ? tx("preview.summaryLeft", { count: totals.create, left: left + totals.skip }) : tx("preview.summary", { count: totals.create })} error={problem}>
        <Button variant="ghost" onClick={onBack}>{tx("nav.back")}</Button>
        <Button isLoading={isWaiting} onClick={next}>{tx("preview.next")}</Button>
      </SelectionBar>
    </div>
  );
}
