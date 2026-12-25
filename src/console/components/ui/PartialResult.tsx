import { Check, CircleAlert, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { Button } from "./Button";
import { DataTable, type Column } from "./DataTable";

/** all = everything went through · partial = some rows were left · interrupted = the work stopped half way · none = nothing went through. */
export type PartialTone = "all" | "partial" | "interrupted" | "none";

const LOOK: Record<PartialTone, { className: string; role: "status" | "alert"; icon: LucideIcon }> = {
  all: { className: "success", role: "status", icon: Check },
  partial: { className: "warning", role: "status", icon: TriangleAlert },
  interrupted: { className: "warning", role: "alert", icon: TriangleAlert },
  none: { className: "error", role: "alert", icon: CircleAlert },
};

export interface CountBox { label: string; value: string }

/** The numbers of a preview or a result, side by side; the same boxes on both so they can be compared. */
export function CountBoxes({ counts }: { counts: readonly CountBox[] }) {
  return (
    <dl className="pc-counts">
      {counts.map((count) => (
        <div key={count.label} className="pc-counts__box">
          <dt>{count.label}</dt>
          <dd className="pc-num">{count.value}</dd>
        </div>
      ))}
    </dl>
  );
}

interface PartialResultProps<T> {
  tone: PartialTone;
  /** How many of the total went through, how many were left, and what changed for those. */
  summary: string;
  summaryRef?: Ref<HTMLParagraphElement>;
  counts: readonly CountBox[];
  /** The rows that were left, each with its reason and the way out. */
  rows: readonly T[];
  columns: readonly Column<T>[];
  rowKey: (row: T) => string;
  caption: string;
  /** Under the table: the result is gone once the page is left. */
  lossNote?: string;
  /** Only for rows that may be sent again. */
  onRetry?: () => void;
  retryLabel?: string;
  isRetrying?: boolean;
  onExport?: () => void;
  exportLabel?: string;
  /** Further actions; the main one comes last. */
  children?: ReactNode;
}

/** The shared shape of a result that may be partial (DESIGN-CONSOLE §14.10): no row disappears silently. */
export function PartialResult<T>({ tone, summary, summaryRef, counts, rows, columns, rowKey, caption, lossNote, onRetry, retryLabel, isRetrying = false, onExport, exportLabel, children }: PartialResultProps<T>) {
  const look = LOOK[tone];
  const Icon = look.icon;
  return (
    <div className="pc-stack">
      <div className={`pc-notice pc-notice--${look.className}`} role={look.role}>
        <Icon className="pc-notice__icon" size={20} aria-hidden="true" />
        <div className="pc-notice__body">
          <p className="pc-num pc-partial__summary" tabIndex={-1} ref={summaryRef}>{summary}</p>
        </div>
      </div>
      <CountBoxes counts={counts} />
      {rows.length > 0 ? (
        <>
          <div className="pc-partial__table">
            <DataTable caption={caption} columns={columns} rows={rows} rowKey={rowKey} />
          </div>
          {lossNote ? <p className="pc-caption">{lossNote}</p> : null}
        </>
      ) : null}
      <div className="pc-actions pc-partial__actions">
        {onRetry && retryLabel ? <Button variant="soft" isLoading={isRetrying} onClick={onRetry}>{retryLabel}</Button> : null}
        {onExport && exportLabel && rows.length > 0 ? <Button variant="outline" disabled={isRetrying} onClick={onExport}>{exportLabel}</Button> : null}
        {children}
      </div>
    </div>
  );
}
