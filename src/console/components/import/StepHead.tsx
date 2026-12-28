import type { ReactNode } from "react";

/** The heading of a step. It takes the focus when the step opens, so a screen reader hears where it is. */
export function StepHead({ title, lead, children }: { title: string; lead?: string; children?: ReactNode }) {
  return (
    <div className="pc-imp-head">
      <div>
        <h2 className="pc-title pc-num" tabIndex={-1}>{title}</h2>
        {lead ? <p className="pc-caption">{lead}</p> : null}
      </div>
      {children}
    </div>
  );
}
