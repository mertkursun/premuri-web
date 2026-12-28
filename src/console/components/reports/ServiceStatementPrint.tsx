import { Printer, X } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { monthName } from "../../lib/format";
import { useOrg } from "../../auth/orgContext";
import { useOrgScope } from "../../hooks/useOrgScope";
import { printReport } from "../../lib/print";
import { hoursAndMinutes } from "../../lib/statement";
import type { ServiceStatement } from "../../types/homeGaps2";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";

/** The service statement of a month on paper: totals, then each patient's visits. A corrected visit is marked. */
export function ServiceStatementPrint({ statement, onClose }: { statement: ServiceStatement; onClose: () => void }) {
  const { t, i18n } = useTranslation("console");
  const { format } = useOrgScope();
  const orgName = useOrg().selected?.orgName ?? "";
  const paper = useRef<HTMLElement>(null);
  const length = (minutes: number) => t("statement.length", hoursAndMinutes(minutes));
  return (
    <section ref={paper} className="pc-card pc-report pc-col-12" aria-labelledby="statement-title">
      <div className="pc-actions pc-noprint">
        <Button size="sm" onClick={() => printReport(paper.current)}><Printer size={16} aria-hidden="true" />{t("statement.print")}</Button>
        <Button size="sm" variant="ghost" onClick={onClose}><X size={16} aria-hidden="true" />{t("common.close")}</Button>
      </div>
      <header className="pc-report__head">
        <p className="pc-report__org">{orgName}</p>
        <h2 className="pc-title" id="statement-title">{t("statement.printTitle", { month: monthName(statement.month, i18n.language) })}</h2>
        <p className="pc-caption">{t("statement.generatedAt", { time: format.dateTime(statement.generatedAt) })}</p>
      </header>
      {statement.isTruncated ? <Notice tone="warning">{t("statement.truncated")}</Notice> : null}
      <dl className="pc-report__facts">
        <div><dt>{t("statement.totals.patients")}</dt><dd className="pc-num">{statement.totals.patients}</dd></div>
        <div><dt>{t("statement.totals.visits")}</dt><dd className="pc-num">{statement.totals.visitCount}</dd></div>
        <div><dt>{t("statement.totals.length")}</dt><dd className="pc-num">{length(statement.totals.visitMinutes)}</dd></div>
        <div><dt>{t("statement.totals.autoClosed")}</dt><dd className="pc-num">{statement.totals.autoClosedCount}</dd></div>
      </dl>
      {statement.rows.length === 0 ? <p>{t("statement.empty")}</p> : null}
      {statement.rows.map((row) => (
        <section key={row.orgPatientId} className="pc-report__block">
          <h3>
            {row.patientName}
            <span className="pc-cell-sub pc-num">{[row.externalRef, t("statement.patientTotal", { count: row.visitCount, length: length(row.visitMinutes) })].filter(Boolean).join(" · ")}</span>
          </h3>
          <table className="pc-report__table">
            <thead>
              <tr>{(["day", "in", "out", "minutes", "carer", "status"] as const).map((column) => <th key={column} scope="col">{t(`statement.column.${column}`)}</th>)}</tr>
            </thead>
            <tbody>
              {row.visits.map((visit) => (
                <tr key={visit.visitId}>
                  <td className="pc-num">{format.day(visit.day)}</td>
                  <td className="pc-num">{format.time(visit.checkInAt)}</td>
                  <td className="pc-num">{visit.checkOutAt ? format.time(visit.checkOutAt) : null}</td>
                  <td className="pc-num">{visit.minutes}</td>
                  <td>{visit.caregiverName}</td>
                  <td>{[t(`statement.status.${visit.status}`), visit.isCorrected ? t("statement.corrected") : null].filter(Boolean).join(" · ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
      <p className="pc-caption">{t("statement.note")}</p>
    </section>
  );
}
