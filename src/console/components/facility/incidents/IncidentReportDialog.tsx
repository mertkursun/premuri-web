import { useState } from "react";
import { useTranslation } from "react-i18next";
import { monthName } from "../../../lib/format";
import { showFlash } from "../../../hooks/flash";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { toCsv, type CsvSeparator } from "../../../lib/csv";
import { downloadCsv, fileSlug } from "../../../lib/download";
import { INCIDENT_CSV_COLUMNS, incidentCsvLine } from "../../../lib/facility/gaps2";
import { fetchIncidentReport } from "../../../services/facility/incidents";
import type { OrgResult } from "../../../services/orgSession";
import type { Facility } from "../../../types/facility";
import type { IncidentReport } from "../../../types/facilityGaps2";
import { Button } from "../../ui/Button";
import { CsvDialog } from "../../ui/CsvDialog";
import { Dialog } from "../../ui/Dialog";
import { OrgErrorNotice } from "../../ui/states";
import { DayPick } from "../DayPick";

interface IncidentReportDialogProps { facility: Facility; today: string; onClose: () => void; onReport: (report: IncidentReport) => void }

/** The month of the incident report and its two forms. The report is asked only from these buttons: each call is an audited export. */
export function IncidentReportDialog({ facility, today, onClose, onReport }: IncidentReportDialogProps) {
  const { t, i18n } = useTranslation("console");
  const { format } = useOrgScope();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [isCsv, setIsCsv] = useState(false);
  const { run, isPending, error, reset } = useOrgAction();
  const print = async () => {
    if (isPending) return;
    const result = await run(() => fetchIncidentReport(facility.id, `${month}-01`, "pdf"));
    if (!result.ok) return;
    onClose();
    onReport(result.data);
  };
  const exportCsv = async (separator: CsvSeparator): Promise<OrgResult<unknown>> => {
    const result = await fetchIncidentReport(facility.id, `${month}-01`, "csv");
    if (!result.ok) return result;
    const header = INCIDENT_CSV_COLUMNS.map((column) => t(`facility.incidents.csv.${column}`));
    const lines = result.data.rows.map((row) => incidentCsvLine(row, { dateTime: format.dateTime, word: (group, code) => t(`facility.incidents.${group}.${code}`) }));
    downloadCsv(`${fileSlug(`${t("facility.incidents.csv.file")}-${facility.name}`)}-${month}.csv`, toCsv(header, lines, separator));
    showFlash(t("csv.done"));
    return result;
  };
  if (isCsv) return <CsvDialog title={t("facility.incidents.report.csvTitle")} summary={t("facility.incidents.report.csvSummary", { month: monthName(month, i18n.language) })} onExport={exportCsv} onClose={onClose} />;
  return (
    <Dialog title={t("facility.incidents.report.open")} onClose={onClose} isLocked={isPending}>
      <div className="pc-form">
        <DayPick id="incident-report-month" kind="month" label={t("facility.g2.month")} value={month} max={today.slice(0, 7)} onChange={(value) => { setMonth(value); reset(); }} />
        <p className="pc-caption">{t("facility.incidents.report.note")}</p>
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button variant="outline" disabled={isPending} onClick={() => setIsCsv(true)}>{t("facility.g2.csv")}</Button>
          <Button isLoading={isPending} onClick={() => void print()}>{t("facility.g2.printPdf")}</Button>
        </div>
      </div>
    </Dialog>
  );
}
