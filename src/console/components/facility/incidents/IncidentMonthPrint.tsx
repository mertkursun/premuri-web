import { Printer, X } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useOrg } from "../../../auth/orgContext";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { incidentMatrix } from "../../../lib/facility/gaps2";
import { monthName } from "../../../lib/format";
import { printReport } from "../../../lib/print";
import type { IncidentReport } from "../../../types/facilityGaps2";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/Notice";

interface IncidentMonthPrintProps { report: IncidentReport; facilityName: string; onClose: () => void }

/** The incidents of a month on paper: kind × unit, then the list. The description is not in the report. */
export function IncidentMonthPrint({ report, facilityName, onClose }: IncidentMonthPrintProps) {
  const { t, i18n } = useTranslation("console");
  const { format } = useOrgScope();
  /* "Aralık 2026", not the first day of the month as the server names it. */
  const monthLabel = monthName(report.month, i18n.language);
  const orgName = useOrg().selected?.orgName ?? "";
  const paper = useRef<HTMLElement>(null);
  const matrix = incidentMatrix(report);
  return (
    <section ref={paper} className="pc-card pc-report" aria-labelledby="incident-report-title">
      <div className="pc-actions pc-noprint">
        <Button size="sm" onClick={() => printReport(paper.current)}><Printer size={16} aria-hidden="true" />{t("facility.g2.print")}</Button>
        <Button size="sm" variant="ghost" onClick={onClose}><X size={16} aria-hidden="true" />{t("common.close")}</Button>
      </div>
      <header className="pc-report__head">
        <p className="pc-report__org">{[orgName, facilityName === orgName ? "" : facilityName].filter(Boolean).join(" · ")}</p>
        <h2 className="pc-title" id="incident-report-title">{t("facility.incidents.report.title", { month: monthLabel })}</h2>
        <p className="pc-caption">{t("facility.g2.generatedAt", { time: format.dateTime(report.generatedAt) })}</p>
      </header>
      {report.isTruncated ? <Notice tone="warning">{t("facility.g2.truncated")}</Notice> : null}
      {report.rows.length === 0 ? (
        <p>{t("facility.incidents.report.empty")}</p>
      ) : (
        <>
          <div className="pc-report__scroll">
            <table className="pc-report__table">
              <thead>
                <tr>
                  <th scope="col">{t("facility.incidents.columns.kind")}</th>
                  {matrix.units.map((unit, index) => <th key={unit.unitId ?? `other-${index}`} scope="col">{unit.unitName ?? t("facility.incidents.report.noUnit")}</th>)}
                  <th scope="col">{t("facility.incidents.report.total")}</th>
                  <th scope="col">{t("facility.incidents.report.severe")}</th>
                </tr>
              </thead>
              <tbody>
                {matrix.lines.map((line) => (
                  <tr key={line.kind}>
                    <th scope="row">{t(`facility.incidents.kind.${line.kind}`)}</th>
                    {line.cells.map((count, index) => <td key={matrix.units[index]?.unitId ?? `other-${index}`} className="pc-num">{count}</td>)}
                    <td className="pc-num">{line.total}</td>
                    <td className="pc-num">{line.severe}</td>
                  </tr>
                ))}
                <tr className="pc-report__total">
                  <th scope="row">{t("facility.incidents.report.total")}</th>
                  {matrix.totals.map((count, index) => <td key={matrix.units[index]?.unitId ?? `other-${index}`} className="pc-num">{count}</td>)}
                  <td className="pc-num">{matrix.total}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
          <div className="pc-report__scroll">
            <table className="pc-report__table">
              <thead>
                <tr>
                  {(["when", "resident", "unit", "kind", "severity", "status", "place", "actionTaken", "notified", "reporter"] as const).map((column) => <th key={column} scope="col">{t(`facility.incidents.report.columns.${column}`)}</th>)}
                </tr>
              </thead>
              <tbody>
                {report.rows.map((row) => (
                  <tr key={row.id}>
                    <td className="pc-num">{format.dateTime(row.occurredAt)}</td>
                    <th scope="row">{row.residentName}</th>
                    <td>{row.unitName}</td>
                    <td>{t(`facility.incidents.kind.${row.kind}`)}</td>
                    <td>{t(`facility.incidents.severity.${row.severity}`)}</td>
                    <td>{t(`facility.incidents.status.${row.status}`)}</td>
                    <td>{[t(`facility.incidents.place.${row.placeCode}`), row.placeNote].filter(Boolean).join(": ")}</td>
                    <td>{row.actionTaken}</td>
                    <td>{row.notified.map((code) => t(`facility.incidents.notified.${code}`)).join(", ")}</td>
                    <td>{row.reporterName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
