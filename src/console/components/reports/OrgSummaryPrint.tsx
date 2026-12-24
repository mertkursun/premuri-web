import { useRef } from "react";
import type { ReportWordsState } from "../../hooks/useReportWords";
import { printReport } from "../../lib/print";
import type { MonthReport } from "../../types/org";
import { PdfFailed } from "./PdfFailed";

interface OrgSummaryPrintProps { rows: readonly MonthReport[]; month: string; words: ReportWordsState }

/** The organization summary as a page to print, shown only when its PDF could not be made. Same texts as the PDF. */
export function OrgSummaryPrint({ rows, month, words }: OrgSummaryPrintProps) {
  const paper = useRef<HTMLElement>(null);
  const { orgName, title, meta, header, lines, note } = words.orgPdf(rows, month);
  return (
    <section ref={paper} className="pc-card pc-report" aria-labelledby="report-org-print">
      <PdfFailed onPrint={() => printReport(paper.current)} />
      <header className="pc-report__head">
        <p className="pc-report__org">{orgName}</p>
        <h2 className="pc-title" id="report-org-print">{title}</h2>
        <p className="pc-caption">{meta}</p>
      </header>
      <div className="pc-report__scroll" tabIndex={0} role="group" aria-labelledby="report-org-print">
        <table className="pc-report__table">
          <thead>
            <tr>{header.map((text) => <th key={text} scope="col">{text}</th>)}</tr>
          </thead>
          <tbody>
            {lines.map((line, row) => (
              <tr key={rows[row]?.groupId ?? row}>
                {line.map((value, column) => (column === 0 ? <th key={header[column]} scope="row">{value}</th> : <td key={header[column]} className="pc-num">{value}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="pc-caption">{note}</p>
    </section>
  );
}
