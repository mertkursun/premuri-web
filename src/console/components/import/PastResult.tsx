import { useQuery } from "@tanstack/react-query";
import { useImportText } from "../../hooks/import/useImportText";
import { keys } from "../../hooks/queryKeys";
import { useOrgScope } from "../../hooks/useOrgScope";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchImportReport } from "../../services/import";
import { RESULT_STATUSES, type ImportRecord, type ImportReport, type RowResult } from "../../services/importContract";
import { Button } from "../ui/Button";
import { DataTable, type Column } from "../ui/DataTable";
import { CountBoxes } from "../ui/PartialResult";
import { LoadError, LoadingState } from "../ui/states";
import { ImportFollowUp } from "./ImportFollowUp";
import { StepHead } from "./StepHead";

/** An import opened later: the server kept row numbers, outcomes and reasons, and none of the cells. */
export function PastResult({ record, onClose }: { record: ImportRecord; onClose: () => void }) {
  const { tx, reason } = useImportText();
  const { orgId, format } = useOrgScope();
  const report = useQuery<ImportReport, OrgError>({ queryKey: keys.importReport(orgId, record.id), queryFn: () => orThrow(fetchImportReport(record.id)) });
  const columns: readonly Column<RowResult>[] = [
    { id: "row", header: tx("resultFile.row"), isRowHeader: true, render: (row) => row.row },
    { id: "status", header: tx("resultFile.status"), render: (row) => tx(`resultStatus.${row.status}`) },
    { id: "why", header: tx("resultFile.reason"), render: (row) => <span className="pc-imp-why">{row.code ? reason({ code: row.code, field: row.field, ...(row.matchRow === null ? {} : { otherRow: row.matchRow }) }) : null}</span> },
  ];
  const rows = report.data?.rows ?? [];
  const left = rows.filter((row) => row.status !== "created");
  return (
    <div className="pc-stack pc-imp">
      <StepHead title={tx("history.name", { kind: tx(`kinds.${record.kind}`), rows: tx("count.rows", { count: record.rowTotal }) })} lead={[format.dateTime(record.createdAt), record.createdBy, tx(`history.status.${report.data?.record.status ?? record.status}`)].filter(Boolean).join(" · ")} />
      <div className="pc-actions"><Button variant="ghost" onClick={onClose}>{tx("nav.back")}</Button></div>
      {!report.data ? (report.error ? <LoadError error={report.error} onRetry={() => void report.refetch()} /> : <LoadingState />) : (
        <>
          <CountBoxes counts={RESULT_STATUSES.map((status) => ({ label: tx(`resultStatus.${status}`), value: format.number(rows.filter((row) => row.status === status).length) }))} />
          {left.length > 0 ? (
            <>
              <div className="pc-card pc-panel"><DataTable caption={tx("result.leftCaption")} columns={columns} rows={left} rowKey={(row) => String(row.row)} /></div>
              <p className="pc-caption">{tx("history.noNames")}</p>
            </>
          ) : null}
          <ImportFollowUp importId={record.id} kind={record.kind} audience={record.facilityId ? "facility" : "home"} isFresh={false} hasCreated={false} />
        </>
      )}
    </div>
  );
}
