import { useIsFacilityRail } from "../../hooks/facility/useOrgMix";
import { Download } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useLogoForPdf } from "../../hooks/useOrgLogo";
import { useOrgScope } from "../../hooks/useOrgScope";
import type { ReportWordsState } from "../../hooks/useReportWords";
import { toCsv, type CsvSeparator } from "../../lib/csv";
import { downloadBlob, downloadCsv, fileSlug } from "../../lib/download";
import { reportMonths, summaryLine } from "../../lib/reports/model";
import { fetchOrgMonth } from "../../services/reports";
import type { MonthReport } from "../../types/org";
import { Button } from "../ui/Button";
import { CsvDialog } from "../ui/CsvDialog";
import { Notice } from "../ui/Notice";
import { SelectField } from "../ui/SelectField";
import { OrgErrorNotice } from "../ui/states";
import { OrgSummaryPrint } from "./OrgSummaryPrint";

/** One line per patient with consent, as PDF or CSV. The server writes the audit row of each download itself. */
export function OrgSummary({ words }: { words: ReportWordsState }) {
  const { t } = useTranslation("console");
  const isFacility = useIsFacilityRail();
  const { orgId } = useOrgScope();
  const logoForPdf = useLogoForPdf();
  const months = reportMonths(words.today);
  const [month, setMonth] = useState(months[1] ?? "");
  const [isCsvOpen, setIsCsvOpen] = useState(false);
  const [problem, setProblem] = useState<"empty" | null>(null);
  /* The numbers of a PDF that could not be made: already read and audited, so they are printed instead of read again. */
  const [unmade, setUnmade] = useState<{ rows: MonthReport[]; month: string } | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const action = useOrgAction();
  const fileName = (kind: string) => `${fileSlug(t("reports.orgTitle"))}-${fileSlug(words.orgName)}-${month.slice(0, 7)}.${kind}`;

  const clear = () => {
    setProblem(null);
    setUnmade(null);
  };

  const makePdf = async () => {
    if (isBusy) return;
    setIsBusy(true);
    clear();
    const result = await action.run(() => fetchOrgMonth(orgId, month, "pdf"));
    if (result.ok && result.data.length === 0) setProblem("empty");
    else if (result.ok) {
      try {
        const { orgPdf } = await import("../../reports/renderPdf");
        downloadBlob(fileName("pdf"), await orgPdf({ ...words.orgPdf(result.data, month), logoUrl: await logoForPdf() }));
        showFlash(t("csv.done"));
      } catch {
        setUnmade({ rows: result.data, month });
      }
    }
    setIsBusy(false);
  };
  const makeCsv = async (separator: CsvSeparator) => {
    clear();
    const result = await fetchOrgMonth(orgId, month, "csv");
    if (!result.ok) return result;
    if (result.data.length === 0) setProblem("empty");
    else {
      downloadCsv(fileName("csv"), toCsv(words.summaryHeader, result.data.map(summaryLine), separator));
      showFlash(t("csv.done"));
    }
    return result;
  };
  return (
    <>
    <section className="pc-card pc-block pc-col-6 pc-noprint" aria-labelledby="report-org-title">
      <h2 className="pc-subtitle" id="report-org-title">{t("reports.orgTitle")}</h2>
      <p className="pc-caption">{t(isFacility ? "reports.resident.orgBody" : "reports.orgBody")}</p>
      <SelectField id="report-org-month" label={t("reports.month")} value={month} disabled={isBusy} options={months.map((value) => ({ value, label: words.monthLabel(value) }))} onChange={(value) => { setMonth(value); clear(); action.reset(); }} />
      {action.error ? <OrgErrorNotice error={action.error} /> : null}
      {problem ? <Notice tone="info">{t("reports.orgEmpty")}</Notice> : null}
      <div className="pc-actions">
        <Button variant="soft" isLoading={isBusy} loadingLabel={t("reports.preparing")} onClick={() => void makePdf()}>{t("reports.orgPdf")}</Button>
        <Button variant="outline" disabled={isBusy} onClick={() => setIsCsvOpen(true)}>
          <Download size={16} aria-hidden="true" />
          {t("csv.open")}
        </Button>
      </div>
      {isCsvOpen ? <CsvDialog title={t("reports.csvTitle")} summary={t(isFacility ? "reports.resident.csvSummary" : "reports.csvSummary", { month: words.monthLabel(month) })} onExport={makeCsv} onClose={() => setIsCsvOpen(false)} /> : null}
    </section>
    <div className="pc-col-12" aria-live="polite">{unmade ? <OrgSummaryPrint rows={unmade.rows} month={unmade.month} words={words} /> : null}</div>
    </>
  );
}
