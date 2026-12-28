import { useState } from "react";
import { useImportText } from "../../hooks/import/useImportText";
import { keys } from "../../hooks/queryKeys";
import { useNow } from "../../hooks/useNow";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { finishImport } from "../../services/import";
import type { ImportRecord } from "../../services/importContract";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { Tag, type TagTone } from "../ui/Tag";
import { UndoDialog } from "./UndoDialog";

const TONE: Record<ImportRecord["status"], TagTone> = { open: "warning", finished: "success", undone: "neutral", undone_partly: "warning" };

/** Imports that stopped half way: the same file goes on where it stopped. */
export function OpenImports({ records, orgId }: { records: readonly ImportRecord[]; orgId: string }) {
  const { tx, failure } = useImportText();
  const { run, isPending, error } = useOrgAction();
  return records.map((record) => (
    <Notice
      key={record.id}
      tone="warning"
      action={<Button variant="outline" size="sm" isLoading={isPending} onClick={() => void run(() => finishImport(record.id), [keys.importState(orgId)])}>{tx("open.close")}</Button>}
    >
      {tx("open.text", { kind: tx(`kinds.${record.kind}`), done: record.doneRows, left: Math.max(0, record.rowTotal - record.doneRows) })}
      {error ? <span className="pc-cell-error"> {failure(error)}</span> : null}
    </Notice>
  ));
}

/** What was imported lately, by whom, and the way back while it is open. */
export function ImportHistory({ records, onOpen }: { records: readonly ImportRecord[]; onOpen: (record: ImportRecord) => void }) {
  const { tx } = useImportText();
  const { format } = useOrgScope();
  const now = useNow().getTime();
  const [undoing, setUndoing] = useState<ImportRecord | null>(null);
  return (
    <section className="pc-card pc-block" aria-labelledby="import-history">
      <h3 id="import-history" className="pc-subtitle">{tx("history.title")}</h3>
      {records.length === 0 ? <p className="pc-caption">{tx("history.empty")}</p> : (
        <ul className="pc-imp-history">
          {records.map((record) => {
            const name = tx("history.name", { kind: tx(`kinds.${record.kind}`), rows: tx("count.rows", { count: record.rowTotal }) });
            const canUndo = (record.status === "finished" || record.status === "undone_partly") && record.undoUntil !== null && Date.parse(record.undoUntil) > now;
            return (
              <li key={record.id}>
                <div>
                  <p className="pc-num">{name}</p>
                  <p className="pc-caption pc-num">{[format.dateTime(record.createdAt), record.createdBy].filter(Boolean).join(" · ")}</p>
                </div>
                <Tag tone={TONE[record.status]}>{tx(`history.status.${record.status}`)}</Tag>
                <div className="pc-actions">
                  <Button variant="ghost" size="sm" aria-label={tx("history.openNamed", { name })} onClick={() => onOpen(record)}>{tx("history.open")}</Button>
                  {canUndo ? <Button variant="ghost" size="sm" aria-label={tx("history.undoNamed", { name })} onClick={() => setUndoing(record)}>{tx("history.undo")}</Button> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {undoing ? <UndoDialog record={undoing} onClose={() => setUndoing(null)} /> : null}
    </section>
  );
}
