import type { ReactNode, Ref } from "react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { countsOf, isRetryable, resultTone, type BulkMode, type BulkRun } from "../../../lib/bulkAssignModel";
import { defaultSeparator, toCsv } from "../../../lib/csv";
import { downloadCsv } from "../../../lib/download";
import { PartialResult } from "../../ui/PartialResult";
import { useSkipColumns, useSkipRows } from "./skipRows";

interface BulkResultProps {
  mode: BulkMode;
  result: BulkRun;
  summaryRef?: Ref<HTMLParagraphElement>;
  /** Sends the pairs that met a busy record once more. */
  onRetryBusy?: () => void;
  isRetrying?: boolean;
  children?: ReactNode;
}

/** The answer of a real run as a partial result: what was written is written, and every pair that was left says why. */
export function BulkResult({ mode, result, summaryRef, onRetryBusy, isRetrying, children }: BulkResultProps) {
  const { t, i18n } = useTranslation("console");
  const { format } = useOrgScope();
  const toRows = useSkipRows();
  const columns = useSkipColumns();
  const counts = countsOf(result);
  const tone = resultTone(counts);
  const rows = toRows(result.skipped);
  const busy = result.skipped.filter(isRetryable).length;
  const numbers = { total: format.number(counts.total), processed: format.number(counts.done + counts.unchanged), skipped: format.number(counts.skipped) };
  const exportRows = () =>
    downloadCsv(
      `${t("bulk.result.fileName")}.csv`,
      toCsv([t("bulk.col.member"), t("bulk.col.patient"), t("bulk.col.reason"), t("bulk.col.help")], rows.map((row) => [row.member, row.patient, row.reason, row.help]), defaultSeparator(i18n.language)),
    );
  return (
    <PartialResult
      tone={tone}
      summary={t(`bulk.result.${mode}.${tone}`, numbers)}
      summaryRef={summaryRef}
      counts={[
        { label: t(`bulk.result.${mode}.done`), value: format.number(counts.done) },
        { label: t(`bulk.result.${mode}.unchanged`), value: format.number(counts.unchanged) },
        { label: t("bulk.result.skipped"), value: format.number(counts.skipped) },
        ...(mode === "unassign" ? [{ label: t("bulk.result.shifts"), value: format.number(counts.shifts) }] : []),
      ]}
      rows={rows}
      columns={columns}
      rowKey={(row) => row.key}
      caption={t("bulk.result.skippedCaption")}
      lossNote={t("bulk.result.lossNote")}
      onRetry={busy > 0 ? onRetryBusy : undefined}
      retryLabel={t("bulk.result.retryBusy", { count: busy })}
      isRetrying={isRetrying}
      onExport={exportRows}
      exportLabel={t("bulk.result.export")}
    >
      {children}
    </PartialResult>
  );
}
