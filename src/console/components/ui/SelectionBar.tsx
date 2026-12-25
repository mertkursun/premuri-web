import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { useDebounced } from "../../hooks/useDebounced";

const ANNOUNCE_AFTER_MS = 500;

interface SelectionBarProps {
  /** What is selected, as one sentence; spoken once the selection has stood still for half a second. */
  summary: string;
  /** Why the main action did nothing (`role="alert"`). */
  error?: string | null;
  /** Fields and actions; the main action comes last. */
  children: ReactNode;
}

/** The sticky bar under a selection: the count, the fields that go with it and the one main action. */
export function SelectionBar({ summary, error = null, children }: SelectionBarProps) {
  const spoken = useDebounced(summary, ANNOUNCE_AFTER_MS);
  return (
    <div className="pc-selbar">
      <p className="pc-selbar__summary pc-num" role="status">{spoken}</p>
      <div className="pc-actions">{children}</div>
      <p className="pc-field__error pc-selbar__error" role="alert">
        {error ? (
          <>
            <CircleAlert size={16} aria-hidden="true" />
            <span>{error}</span>
          </>
        ) : null}
      </p>
    </div>
  );
}
