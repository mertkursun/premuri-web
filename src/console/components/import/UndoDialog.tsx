import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useImportText } from "../../hooks/import/useImportText";
import { keys } from "../../hooks/queryKeys";
import { useOrgScope } from "../../hooks/useOrgScope";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { undoImport } from "../../services/import";
import { UNDO_COUNTS, type ImportCounts, type ImportRecord, type UndoReply } from "../../services/importContract";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { LoadError, LoadingState } from "../ui/states";

const sumOf = (counts: ImportCounts): number => UNDO_COUNTS.reduce((sum, key) => sum + (counts[key] ?? 0), 0);
const plus = (a: ImportCounts, b: ImportCounts): ImportCounts => Object.fromEntries(UNDO_COUNTS.map((key) => [key, (a[key] ?? 0) + (b[key] ?? 0)]));
const KEPT_SHOWN = 20;

/**
 * Takes an import back, and the structure that was approved together with it. A trial run says first what would go and
 * what has been used since and stays. The real one goes in parts until the server says that it is done.
 */
export function UndoDialog({ record, onClose, onDone }: { record: ImportRecord; onClose: () => void; onDone?: () => void }) {
  const { tx, failure } = useImportText();
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const client = useQueryClient();
  const [removed, setRemoved] = useState<ImportCounts | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<OrgError | null>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const trial = useQuery<UndoReply, OrgError>({ queryKey: [...keys.importReport(orgId, record.id), "undo"], queryFn: () => orThrow(undoImport(record.id, true)), refetchOnMount: "always", staleTime: Infinity, gcTime: 0 });
  /* The harmless button has the focus from the first moment on. */
  useEffect(() => cancel.current?.focus(), []);

  const listOf = (counts: ImportCounts) => UNDO_COUNTS.filter((key) => (counts[key] ?? 0) > 0).map((key) => tx(key === "people" ? `undo.people.${record.facilityId ? "facility" : "home"}` : `undo.item.${key}`, { count: counts[key] }));
  const total = trial.data ? sumOf(trial.data.removed) : 0;
  const run = async () => {
    if (isRunning) return;
    setIsRunning(true);
    setError(null);
    let all: ImportCounts = removed ?? {};
    let isDone = false;
    while (!isDone) {
      const reply = await undoImport(record.id, false);
      if (!reply.ok) {
        setError(reply.error);
        break;
      }
      /* A part that removed nothing and is not the last one would go round for ever. */
      isDone = reply.data.isDone || sumOf(reply.data.removed) === 0;
      all = plus(all, reply.data.removed);
      setRemoved(all);
    }
    setIsRunning(false);
    void client.invalidateQueries({ queryKey: keys.org(orgId) });
    if (!isDone) return;
    onDone?.();
    onClose();
  };
  const body = () => {
    if (!trial.data) return trial.error ? (trial.error.code === "IMPORT_UNDO_EXPIRED" ? <Notice tone="lock">{failure(trial.error, { date: record.undoUntil ? format.date(record.undoUntil) : "" })}</Notice> : <LoadError error={trial.error} onRetry={() => void trial.refetch()} />) : <LoadingState />;
    const { kept } = trial.data;
    return (
      <>
        {total === 0 ? <Notice tone="info">{tx("undo.nothing")}</Notice> : (
          <div>
            <h3 className="pc-subtitle">{tx("undo.removed")}</h3>
            <ul className="pc-effects pc-num">{listOf(trial.data.removed).map((line) => <li key={line}>{line}</li>)}</ul>
          </div>
        )}
        {kept.length > 0 ? (
          <div>
            <h3 className="pc-subtitle">{tx("undo.kept")}</h3>
            <ul className="pc-effects pc-num">
              {kept.slice(0, KEPT_SHOWN).map((item) => <li key={`${item.entity}-${item.row}`}>{tx("undo.keptRow", { row: item.row, why: tx([`undoCodes.${item.code}`, "undoCodes.UNKNOWN"]) })}</li>)}
              {kept.length > KEPT_SHOWN ? <li>{tx("undo.keptMore", { count: kept.length - KEPT_SHOWN })}</li> : null}
            </ul>
          </div>
        ) : null}
        {total > 0 ? <p>{tx(record.kind === "staff" ? "undo.staff" : "undo.forever")}</p> : null}
      </>
    );
  };
  const isPartly = removed !== null && !isRunning;
  return (
    <Dialog title={tx("undo.title")} onClose={onClose} isLocked={isRunning} isWide>
      <div className="pc-form">
        {body()}
        <p className="pc-num" role="status">{isRunning ? tx("undo.running", { total, done: sumOf(removed ?? {}) }) : ""}</p>
        {error ? <Notice tone="error">{failure(error, { date: record.undoUntil ? format.date(record.undoUntil) : "" })}</Notice> : null}
        <div className="pc-dialog__actions">
          <Button ref={cancel} variant="ghost" disabled={isRunning} onClick={onClose}>{total === 0 && trial.data ? t("common.close") : t("common.cancel")}</Button>
          {total > 0 ? <Button variant="danger" isLoading={isRunning} onClick={() => void run()}>{tx(isPartly ? "undo.rest" : "undo.confirm", { count: total })}</Button> : null}
        </div>
      </div>
    </Dialog>
  );
}
