import { useState } from "react";
import { useImportText } from "../../hooks/import/useImportText";
import type { ImportWizardModel } from "../../hooks/import/useImportWizard";
import { useOrgScope } from "../../hooks/useOrgScope";
import { defaultSeparator } from "../../lib/csv";
import { downloadCsv } from "../../lib/download";
import { rowText } from "../../lib/import/previewModel";
import { resultCsv } from "../../lib/import/resultCsv";
import { outcomeOf } from "../../lib/import/runModel";
import type { PreparedRow } from "../../lib/import/types";
import { Button } from "../ui/Button";
import type { Column } from "../ui/DataTable";
import { Notice } from "../ui/Notice";
import { PartialResult, type PartialTone } from "../ui/PartialResult";
import { ImportFollowUp } from "./ImportFollowUp";
import { StepHead } from "./StepHead";

/** Step 6 at its end: what was made, what is next, what stayed out and why. */
export function ResultStep({ wizard, onSaved, onReset }: { wizard: ImportWizardModel; onSaved: () => void; onReset: () => void }) {
  const { tx, say, reason, failure, lang } = useImportText();
  const { format } = useOrgScope();
  const { state, dispatch, all, run } = wizard;
  const [isUndone, setIsUndone] = useState(false);
  const kind = state.kind ?? "residents";
  const { all: results, counts, waiting, left } = outcomeOf(state, all);
  const isStopped = state.run?.status === "stopped";
  const made = tx(`noun.${kind}`, { count: counts.created });
  const madeKey = kind === "staff" ? "staff" : "people";
  const done = counts.created + counts.exists + counts.skipped + counts.error;
  const tone: PartialTone = isStopped ? "interrupted" : counts.created === 0 && counts.exists === 0 && counts.skipped === 0 ? "none" : left.length > 0 ? "partial" : "all";
  const summary =
    tone === "interrupted" ? tx("result.interrupted", { done, left: waiting })
    : tone === "none" ? tx("result.none", { count: all.length })
    : counts.created === 0 ? tx("result.nothingNew")
    : tone === "partial" ? tx(`result.partial.${madeKey}`, { made, count: left.length })
    : tx(`result.all.${madeKey}`, { made });

  const whyLeft = (row: PreparedRow): string => {
    const result = results.get(row.row);
    if (result?.code) return reason({ code: result.code, field: result.field, ...(result.matchRow === null ? {} : { otherRow: result.matchRow }) });
    if (result) return tx(`resultStatus.${result.status}`);
    if (row.issues.length > 0) return row.issues.map(reason).join(" ");
    return tx(isStopped && !state.choices.excluded.has(row.row) ? "result.whyWaiting" : "result.whyOut");
  };
  const columns: readonly Column<PreparedRow>[] = [
    { id: "row", header: tx("resultFile.row"), render: (row) => row.row },
    { id: "name", header: tx(`preview.who.${kind}`), isRowHeader: true, render: (row) => <span className="pc-cell-clip">{rowText(kind, row).name || tx("preview.noName")}</span> },
    { id: "why", header: tx("resultFile.reason"), render: (row) => <span className="pc-imp-why">{whyLeft(row)}</span> },
  ];
  const save = () => {
    downloadCsv(`${tx("resultFile.name")}.csv`, resultCsv({ kind, rows: all, results, separator: defaultSeparator(lang), text: say }));
    onSaved();
  };
  const own = state.run?.parts.findLast((part) => part.importId !== null) ?? null;
  const importId = own?.importId ?? state.session.importIds.at(-1) ?? null;
  const error = state.run?.error ?? null;
  return (
    <>
      <StepHead title={tx(isStopped ? "result.titleStopped" : "result.title")} />
      {error ? <Notice tone="error">{failure(error, { left: waiting, count: all.length })}</Notice> : null}
      {isUndone ? <Notice tone="success">{tx("undo.done")}</Notice> : null}
      <PartialResult
        tone={tone}
        summary={summary}
        counts={[
          { label: tx("run.created"), value: format.number(counts.created) },
          { label: tx("run.exists"), value: format.number(counts.exists) },
          { label: tx("result.leftOut"), value: format.number(Math.max(0, left.length - waiting)) },
          ...(isStopped ? [{ label: tx("run.waiting"), value: format.number(waiting) }] : []),
        ]}
        rows={left}
        columns={columns}
        rowKey={(row) => String(row.row)}
        caption={tx("result.leftCaption")}
        lossNote={tx("result.loss")}
      >
        {isStopped ? <Button onClick={run.resume}>{tx("run.resume", { count: waiting })}</Button> : left.length > 0 && !isUndone ? <Button variant="soft" onClick={() => dispatch({ type: "fix" })}>{tx("result.fix")}</Button> : null}
        <Button variant="outline" onClick={save}>{tx("result.download")}</Button>
      </PartialResult>
      {importId ? <ImportFollowUp importId={importId} kind={kind} audience={state.audience} isFresh={!isStopped} hasCreated={counts.created > 0} onUndone={() => setIsUndone(true)} /> : null}
      <div className="pc-actions"><Button variant="outline" onClick={onReset}>{tx("result.another")}</Button></div>
    </>
  );
}
