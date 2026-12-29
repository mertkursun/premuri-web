import type { ReactNode } from "react";

export function Facts({ items }: { items: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="pc-report__facts">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A console card: title bar (with the card's main action at its end) and a body; a table in it runs edge to edge. */
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="pc-card pc-panel" aria-label={title}>
      <div className="pc-panel__bar"><h2 className="pc-subtitle">{title}</h2>{action ? <div className="pc-push-end">{action}</div> : null}</div>
      <div className="pc-section__body">{children}</div>
    </section>
  );
}
