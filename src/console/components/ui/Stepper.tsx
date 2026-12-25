import { Check } from "lucide-react";

interface StepperProps {
  label: string;
  steps: readonly { id: string; label: string }[];
  current: string;
  /** Read after a finished step ("tamamlandı"). */
  doneLabel: string;
}

/** Where a stepped flow stands. Not focusable: the step's own heading takes the focus when it opens. */
export function Stepper({ label, steps, current, doneLabel }: StepperProps) {
  const at = steps.findIndex((step) => step.id === current);
  return (
    <ol className="pc-stepper" aria-label={label}>
      {steps.map((step, index) => {
        const state = index < at ? "done" : index === at ? "current" : "waiting";
        return (
          <li key={step.id} className="pc-stepper__step" data-state={state} aria-current={state === "current" ? "step" : undefined}>
            <span className="pc-stepper__mark pc-num" aria-hidden="true">{state === "done" ? <Check size={14} /> : index + 1}</span>
            {step.label}
            {state === "done" ? <span className="pc-sr">{doneLabel}</span> : null}
          </li>
        );
      })}
    </ol>
  );
}
