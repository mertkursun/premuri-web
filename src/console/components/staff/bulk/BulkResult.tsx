import { useState, type ReactNode, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { countsOf, isRetryable, resultTone, type BulkMode, type BulkRun } from "../../../lib/bulkAssignModel";
import { toCsv, type CsvSeparator } from "../../../lib/csv";
import { downloadCsv } from "../../../lib/download";
import { logExport } from "../../../services/exportAudit";
import type { OrgResult } from "../../../services/orgSession";
import { CsvDialog } from "../../ui/CsvDialog";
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
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const [isCsvOpen, setIsCsvOpen] = useState(false);
  const toRows = useSkipRows();
  const columns = useSkipColumns();
  const counts = countsOf(result);
  const tone = resultTone(counts);
  const rows = toRows(result.skipped);
  const busy = result.skipped.filter(isRetryable).length;
  const numbers = { total: format.number(counts.total), processed: format.number(counts.done + counts.unchanged), skipped: format.number(counts.skipped) };
  /* The audit row first (`bulk_skipped`); without it nothing is downloaded. */
  const exportCsv = async (separator: CsvSeparator): Promise<OrgResult<true>> => {
    const logged = await logExport(orgId, "bulk_skipped", rows.length);
    if (!logged.ok) return logged;
    downloadCsv(
      `${t("bulk.result.fileName")}.csv`,
      toCsv([t("bulk.col.member"), t("bulk.col.patient"), t("bulk.col.reason"), t("bulk.col.help")], rows.map((row) => [row.member, row.patient, row.reason, row.help]), separator),
    );
    return logged;
  };
  return (
    <>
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
        onExport={() => setIsCsvOpen(true)}
        exportLabel={t("bulk.result.export")}
      >
        {children}
      </PartialResult>
      {isCsvOpen ? <CsvDialog title={t("bulk.result.csvTitle")} summary={t("bulk.result.csvSummary", { count: rows.length })} onExport={exportCsv} onClose={() => setIsCsvOpen(false)} /> : null}
    </>
  );
}
