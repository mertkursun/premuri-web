import { Check } from "lucide-react";
import { useImportText } from "../../hooks/import/useImportText";
import type { Step } from "../../lib/import/wizard";

/** The run is shown inside "Result": it turns into the result in the same place. */
const SHOWN = ["kind", "file", "columns", "preview", "confirm", "result"] as const satisfies readonly Step[];

/** Where the import stands. A finished step is a way back until rows have been written; a coming one is no button. */
export function ImportStepper({ step, isLocked, onGo }: { step: Step; isLocked: boolean; onGo: (step: Step) => void }) {
  const { tx } = useImportText();
  const shown = step === "run" ? "result" : step;
  const at = SHOWN.indexOf(shown);
  return (
    <nav aria-label={tx("steps.label")} className="pc-imp-steps">
      <p className="pc-imp-steps__short pc-num">
        {tx("steps.short", { n: at + 1, total: SHOWN.length })} <strong>{tx(`steps.${shown}`)}</strong>
      </p>
      <ol className="pc-stepper">
        {SHOWN.map((id, index) => {
          const state = index < at ? "done" : index === at ? "current" : "waiting";
          const body = (
            <>
              <span className="pc-stepper__mark pc-num" aria-hidden="true">{state === "done" ? <Check size={14} /> : index + 1}</span>
              {tx(`steps.${id}`)}
              {state === "done" ? <span className="pc-sr">{tx("steps.done")}</span> : null}
            </>
          );
          return (
            <li key={id} className="pc-stepper__step" data-state={state} aria-current={state === "current" ? "step" : undefined}>
              {state === "done" && !isLocked ? <button type="button" className="pc-imp-steps__back" onClick={() => onGo(id)}>{body}</button> : body}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
