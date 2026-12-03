import { ChevronRight, ChevronsRight, Clock, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type Tone = "ok" | "warn" | "danger" | "soft" | "sunk" | "admin";

export function Chip({ tone, icon: Icon, children }: { tone: Tone; icon?: LucideIcon; children: ReactNode }) {
  return (
    <span className={`a-chip a-chip--${tone}`}>
      {Icon ? <Icon /> : null}
      {children}
    </span>
  );
}

export function Bead({ status, icon: Icon }: { status: "pending" | "late" | "done"; icon?: LucideIcon }) {
  const Glyph = status === "late" ? Clock : Icon;
  return <span className={status === "pending" ? "a-bead" : `a-bead a-bead--${status}`}>{Glyph ? <Glyph /> : null}</span>;
}

export function IconBox({ icon: Icon }: { icon: LucideIcon }) {
  return <span className="a-iconbox"><Icon /></span>;
}

/** The swipe-to-confirm rail (static: the thumb sits at the start). */
export function SwipeRail({ label }: { label: string }) {
  return (
    <div className="a-rail">
      <span className="a-rail__label">{label}</span>
      <span className="a-rail__thumb"><ChevronsRight /></span>
    </div>
  );
}

export function Segmented({ items, active }: { items: readonly string[]; active: number }) {
  return (
    <div className="a-seg">
      {items.map((item, i) => (
        <span key={item} className={i === active ? "a-seg__item a-seg__item--on" : "a-seg__item"}>{item}</span>
      ))}
    </div>
  );
}

interface RowProps { icon: LucideIcon; title: string; sub?: string; trailing?: ReactNode }

/** A settings-style list row: icon, title, optional second line, chevron. */
export function Row({ icon: Icon, title, sub, trailing }: RowProps) {
  return (
    <div className="a-row">
      <Icon />
      <div className="app__grow">
        <div className="app__heading">{title}</div>
        {sub ? <div className="app__caption">{sub}</div> : null}
      </div>
      {trailing}
      <ChevronRight className="a-row__chev" />
    </div>
  );
}
