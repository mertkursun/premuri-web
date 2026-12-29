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

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="pc-card pc-panel" aria-label={title}>
      <div className="pc-panel__bar"><h2 className="pc-subtitle">{title}</h2></div>
      <div className="pc-panel__bar pc-stack">{children}</div>
    </section>
  );
}
