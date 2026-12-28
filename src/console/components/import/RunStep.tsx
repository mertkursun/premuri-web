import { Check, Loader } from "lucide-react";
import { useEffect } from "react";
import { useImportText } from "../../hooks/import/useImportText";
import type { ImportWizardModel } from "../../hooks/import/useImportWizard";
import { useOrgScope } from "../../hooks/useOrgScope";
import { currentPart, SMALL_RUN, stopKind } from "../../lib/import/runModel";
import type { ResultStatus } from "../../services/importContract";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { CountBoxes } from "../ui/PartialResult";
import { StepHead } from "./StepHead";
import { StopButton } from "./StopButton";

/** Rows on their way. The numbers move when a part has been answered and at no other time. */
export function RunStep({ wizard }: { wizard: ImportWizardModel }) {
  const { tx, failure } = useImportText();
  const { format } = useOrgScope();
  const { state, dispatch, run } = wizard;
  const current = state.run;
  const error = current?.error ?? null;
  const cause = error ? stopKind(error) : null;
  const bedless = current?.bedless ?? null;
  /* Stopped by the user, or by something that trying again would not change: the partial result takes over. */
  const isOver = current?.status === "stopped" && bedless === null && (cause === null || cause === "final");
  useEffect(() => {
    if (isOver) dispatch({ type: "showResult" });
  }, [isOver, dispatch]);
  if (!current) return null;
  const part = currentPart(current);
  if (!part) return null;

  const left = part.total - part.done;
  const count = (status: ResultStatus) => [...part.results.values()].filter((result) => result.status === status).length;
  const boxes = [
    { label: tx("run.created"), value: format.number(count("created")) },
    { label: tx("run.passed"), value: format.number(count("exists") + count("skipped")) },
    { label: tx("run.failed"), value: format.number(count("error")) },
    { label: tx("run.waiting"), value: format.number(left) },
  ];
  const isSmall = current.parts.every((item) => item.total <= SMALL_RUN);
  const isRunning = current.status === "running";
  const at = current.parts.indexOf(part);
  const isEnding = part.done >= part.total;
  const stages = [
    ...current.parts.map((item, index) => ({ key: item.kind, label: tx(`run.stage.${item.kind}`), state: index < at || item.isFinished || (index === at && isEnding) ? "done" : index === at ? "now" : "later" })),
    { key: "end", label: tx("run.stage.end"), state: at === current.parts.length - 1 && isEnding ? "now" : "later" },
  ];
  const resume = (
    <>
      <Button size="sm" onClick={run.resume}>{cause === "busy" ? tx("nav.retry") : tx("run.resume", { count: left })}</Button>
      <Button variant="outline" size="sm" onClick={() => dispatch({ type: "showResult" })}>{tx("run.later")}</Button>
    </>
  );
  return (
    <>
      <StepHead title={tx(`run.title.${part.kind}`)} lead={isRunning ? tx("run.keepOpen") : undefined} />
      {bedless !== null ? (
        <Notice tone="warning" action={<><Button size="sm" onClick={run.resume}>{tx("run.goOnBedless")}</Button><Button variant="outline" size="sm" onClick={() => dispatch({ type: "showResult" })}>{tx("run.later")}</Button></>}>{tx("run.bedless", { count: bedless })}</Notice>
      ) : null}
      {cause === "lost" ? <Notice tone="warning" icon="offline" action={resume}>{tx("run.lost", { total: part.total, done: part.done, left })}</Notice> : null}
      {cause === "busy" && error ? <Notice tone="warning" action={resume}>{failure(error)}</Notice> : null}
      {cause === "daily" && error ? <Notice tone="warning" action={<Button variant="outline" size="sm" onClick={() => dispatch({ type: "showResult" })}>{tx("run.later")}</Button>}>{failure(error, { left })}</Notice> : null}
      <section className="pc-card pc-block" aria-label={tx("run.progress")}>
        {isSmall ? (
          <ol className="pc-imp-stages">
            {stages.map((stage) => (
              <li key={stage.key} data-state={stage.state}>
                <span aria-hidden="true">{stage.state === "done" ? <Check size={16} /> : stage.state === "now" && isRunning ? <Loader className="pc-spin" size={16} /> : null}</span>
                {stage.label}
                <span className="pc-sr">{tx(`run.stageState.${stage.state}`)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <>
            <p className="pc-imp-big pc-num"><strong>{format.number(part.done)}</strong> {tx("run.of", { total: format.number(part.total) })}</p>
            <div className="pc-imp-bar" role="progressbar" aria-label={tx("run.progress")} aria-valuemin={0} aria-valuemax={part.total} aria-valuenow={part.done}><span style={{ transform: `scaleX(${part.total === 0 ? 0 : part.done / part.total})` }} /></div>
          </>
        )}
        <CountBoxes counts={boxes} />
        <p className="pc-sr" role="status">{tx("run.spoken", { total: part.total, done: part.done })}</p>
      </section>
      {isRunning ? <div className="pc-actions"><StopButton onStop={run.stop} /></div> : null}
    </>
  );
}
