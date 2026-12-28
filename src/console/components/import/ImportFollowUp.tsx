import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useImportText } from "../../hooks/import/useImportText";
import { keys } from "../../hooks/queryKeys";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import type { Audience } from "../../lib/import/wizard";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchImportReport } from "../../services/import";
import type { ImportKind, ImportReport } from "../../services/importContract";
import { Button } from "../ui/Button";
import { LoadError, LoadingState } from "../ui/states";
import { SendInvites } from "./SendInvites";
import { TodoList } from "./TodoList";
import { UndoDialog } from "./UndoDialog";

interface ImportFollowUpProps {
  importId: string;
  kind: ImportKind;
  audience: Audience | null;
  /** Just finished on this page: family and caregiver work is named too. */
  isFresh: boolean;
  hasCreated: boolean;
  onUndone?: () => void;
}

/** What an import leaves to do, read from the server each time, and the way to take the import back. */
export function ImportFollowUp({ importId, kind, audience, isFresh, hasCreated, onUndone }: ImportFollowUpProps) {
  const { tx } = useImportText();
  const { orgId, format } = useOrgScope();
  const now = useNow().getTime();
  const [isUndoing, setIsUndoing] = useState(false);
  const report = useQuery<ImportReport, OrgError>({ queryKey: keys.importReport(orgId, importId), queryFn: () => orThrow(fetchImportReport(importId)), refetchOnMount: "always", refetchOnWindowFocus: true });
  if (!report.data) return report.error ? <LoadError error={report.error} onRetry={() => void report.refetch()} /> : <LoadingState />;
  const { record } = report.data;
  const isUndone = record.status === "undone";
  const canUndo = !isUndone && record.undoUntil !== null && Date.parse(record.undoUntil) > now;
  return (
    <>
      {isUndone ? null : kind === "staff" ? <SendInvites importId={importId} /> : <TodoList report={report.data} kind={kind} audience={audience ?? (record.facilityId ? "facility" : "home")} isFresh={isFresh && hasCreated} />}
      {canUndo && record.undoUntil ? (
        <div className="pc-actions">
          <Button variant="danger-outline" onClick={() => setIsUndoing(true)}>{tx("result.undo")}</Button>
          <p className="pc-caption">{tx("undo.until", { date: format.date(record.undoUntil) })}</p>
        </div>
      ) : record.status === "finished" && record.undoUntil ? <p className="pc-caption">{tx("request.IMPORT_UNDO_EXPIRED", { date: format.date(record.undoUntil) })}</p> : null}
      {isUndoing ? <UndoDialog record={record} onClose={() => setIsUndoing(false)} onDone={onUndone} /> : null}
    </>
  );
}
