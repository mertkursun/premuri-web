import { useState, type ReactNode } from "react";
import { useImportText } from "../../hooks/import/useImportText";
import type { Edits } from "../../lib/import/validateRow";
import { ConfirmDialog } from "../facility/ConfirmDialog";

/** Another file, sheet or mapping forgets the corrections of the preview; that is asked about first, and only when there are some. */
export function useDiscardGuard(edits: Edits): { guard: (action: () => void) => void; dialog: ReactNode } {
  const { tx } = useImportText();
  const [waiting, setWaiting] = useState<{ action: () => void } | null>(null);
  const guard = (action: () => void) => {
    if (Object.keys(edits).length > 0) setWaiting({ action });
    else action();
  };
  const dialog = waiting ? (
    <ConfirmDialog title={tx("discard.title")} confirmLabel={tx("discard.confirm")} onConfirm={() => Promise.resolve({ ok: true, data: true })} onDone={waiting.action} onClose={() => setWaiting(null)}>
      <p>{tx("discard.body", { count: Object.keys(edits).length })}</p>
    </ConfirmDialog>
  ) : null;
  return { guard, dialog };
}
