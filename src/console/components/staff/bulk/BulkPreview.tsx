import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { countsOf, type BulkMode, type BulkRun } from "../../../lib/bulkAssignModel";
import type { OrgError } from "../../../services/errors";
import { Button } from "../../ui/Button";
import { DataTable } from "../../ui/DataTable";
import { CountBoxes } from "../../ui/PartialResult";
import { LoadError, LoadingState } from "../../ui/states";
import { useSkipColumns, useSkipRows } from "./skipRows";

interface BulkPreviewProps {
  mode: BulkMode;
  /** The server's dry run; null while it is on its way. Nothing here is counted by the browser. */
  preview: BulkRun | null;
  /** The dry run did not arrive: no preview is drawn. */
  error?: OrgError | null;
  onRetry?: () => void;
  onConfirm: () => void;
  isPending: boolean;
  onBack?: () => void;
  backLabel?: string;
}

/** What the real run will do, as the server says it: three numbers, the pairs it will leave alone, and the one action. */
export function BulkPreview({ mode, preview, error = null, onRetry, onConfirm, isPending, onBack, backLabel }: BulkPreviewProps) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const toRows = useSkipRows();
  const columns = useSkipColumns();
  const [isNothing, setIsNothing] = useState(false);
  if (error) return <LoadError error={error} onRetry={onRetry ?? (() => undefined)} />;
  if (!preview) return <LoadingState />;
  const counts = countsOf(preview);
  const rows = toRows(preview.skipped);
  const confirm = () => {
    setIsNothing(counts.done === 0);
    if (counts.done > 0) onConfirm();
  };
  return (
    <div className="pc-stack">
      <CountBoxes
        counts={[
          { label: t(`bulk.preview.${mode}.done`), value: format.number(counts.done) },
          { label: t(`bulk.preview.${mode}.unchanged`), value: format.number(counts.unchanged) },
          { label: t("bulk.preview.skipped"), value: format.number(counts.skipped) },
        ]}
      />
      {mode === "unassign" ? <p className="pc-num">{t("bulk.preview.unassignNote", { removed: format.number(counts.done), shifts: format.number(counts.shifts) })}</p> : null}
      {rows.length > 0 ? <DataTable caption={t("bulk.preview.skippedCaption")} columns={columns} rows={rows} rowKey={(row) => row.key} /> : null}
      <p className="pc-field__error" role="alert">{isNothing ? t(`bulk.preview.${mode}.nothing`) : null}</p>
      <div className="pc-actions pc-partial__actions">
        {onBack && backLabel ? <Button variant="ghost" disabled={isPending} onClick={onBack}>{backLabel}</Button> : null}
        <Button variant={mode === "unassign" ? "danger" : "primary"} isLoading={isPending} loadingLabel={t(`bulk.preview.${mode}.pending`)} onClick={confirm}>
          {t(`bulk.preview.${mode}.confirm`, { count: counts.done })}
        </Button>
      </div>
    </div>
  );
}
