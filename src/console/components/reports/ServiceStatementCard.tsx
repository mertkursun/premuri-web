import { useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { useNow } from "../../hooks/useNow";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { toCsv, type CsvSeparator } from "../../lib/csv";
import { downloadCsv, fileSlug } from "../../lib/download";
import { localDay, monthName } from "../../lib/format";
import { STATEMENT_CSV_COLUMNS, statementCsvLines } from "../../lib/statement";
import type { OrgResult } from "../../services/orgSession";
import { fetchServiceStatement } from "../../services/reports";
import type { ServiceStatement } from "../../types/homeGaps2";
import type { OrgPatient } from "../../types/org";
import { DayPick } from "../facility/DayPick";
import { Button } from "../ui/Button";
import { CsvDialog } from "../ui/CsvDialog";
import { FilterSelect } from "../ui/FilterSelect";
import { OrgErrorNotice } from "../ui/states";
import { ServiceStatementPrint } from "./ServiceStatementPrint";

/**
 * The monthly service statement (CARE-HOME-API §12.9): the visits of a month per patient, for printing or as CSV.
 * Drawn for owner and manager only; the statement is asked from the buttons, each call being an audited export.
 */
export function ServiceStatementCard({ patients }: { patients: readonly OrgPatient[] }) {
  const { t, i18n } = useTranslation("console");
  const { orgId, timeZone, format } = useOrgScope();
  const thisMonth = localDay(useNow(), timeZone).slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [isCsv, setIsCsv] = useState(false);
  const [statement, setStatement] = useState<ServiceStatement | null>(null);
  const { run, isPending, error, reset } = useOrgAction();
  const print = async () => {
    if (isPending) return;
    const result = await run(() => fetchServiceStatement(orgId, `${month}-01`, "pdf", groupId));
    if (result.ok) setStatement(result.data);
  };
  const exportCsv = async (separator: CsvSeparator): Promise<OrgResult<unknown>> => {
    const result = await fetchServiceStatement(orgId, `${month}-01`, "csv", groupId);
    if (!result.ok) return result;
    const lines = statementCsvLines(result.data, { day: format.day, time: format.time, status: (code) => t(`statement.status.${code}`), yes: t("statement.yes"), no: t("statement.no") });
    downloadCsv(`${fileSlug(t("statement.title"))}-${month}.csv`, toCsv(STATEMENT_CSV_COLUMNS.map((column) => t(`statement.column.${column}`)), lines, separator));
    showFlash(t("csv.done"));
    return result;
  };
  const change = (apply: () => void) => {
    apply();
    setStatement(null);
    reset();
  };
  return (
    <>
      <section className="pc-card pc-panel pc-col-12 pc-noprint" aria-labelledby="statement-card-title">
        <div className="pc-panel__bar">
          <div className="pc-filters">
            <h2 className="pc-subtitle" id="statement-card-title">{t("statement.title")}</h2>
            <DayPick id="statement-month" kind="month" label={t("reports.month")} value={month} max={thisMonth} isDisabled={isPending} onChange={(value) => change(() => setMonth(value))} />
            <FilterSelect id="statement-patient" label={t("statement.patient")} value={groupId} allLabel={t("statement.allPatients")} options={patients.flatMap((patient) => (patient.groupId ? [{ value: patient.groupId, label: patient.displayName }] : []))} onChange={(value) => change(() => setGroupId(value))} />
          </div>
          <div className="pc-actions">
            <Button size="sm" variant="outline" disabled={isPending} onClick={() => setIsCsv(true)}>{t("statement.csv")}</Button>
            <Button size="sm" isLoading={isPending} onClick={() => void print()}>{t("statement.printPdf")}</Button>
          </div>
        </div>
        {error ? <OrgErrorNotice error={error} /> : null}
      </section>
      {statement ? <ServiceStatementPrint statement={statement} onClose={() => setStatement(null)} /> : null}
      {isCsv ? <CsvDialog title={t("statement.csvTitle")} summary={t("statement.csvSummary", { month: monthName(month, i18n.language) })} onExport={exportCsv} onClose={() => setIsCsv(false)} /> : null}
    </>
  );
}
