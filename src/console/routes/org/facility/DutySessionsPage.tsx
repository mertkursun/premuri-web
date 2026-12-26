import { Download, Timer } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { Button } from "../../../components/ui/Button";
import { CsvDialog } from "../../../components/ui/CsvDialog";
import { DataTable, type Column } from "../../../components/ui/DataTable";
import { Notice } from "../../../components/ui/Notice";
import { RangeFilter } from "../../../components/ui/RangeFilter";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { Tag } from "../../../components/ui/Tag";
import { useDutySessions, useStructure } from "../../../hooks/facility/queries";
import { useDayRange } from "../../../hooks/useDayRange";
import { useNow } from "../../../hooks/useNow";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { useStaffNames } from "../../../hooks/useStaffNames";
import { toCsv, type CsvSeparator } from "../../../lib/csv";
import { rangeSpan } from "../../../lib/dateRange";
import { downloadCsv } from "../../../lib/download";
import { dutyCsvRows, dutyLengthMs, marksOf } from "../../../lib/facility/duty";
import { localDay } from "../../../lib/format";
import { toLocalInput } from "../../../lib/visitsModel";
import { logDutyExport } from "../../../services/facility/duty";
import type { DutySession, Facility } from "../../../types/facility";

const CSV_COLUMNS = ["staff", "unit", "plannedStart", "plannedEnd", "started", "ended", "minutes", "status", "marks"] as const;

/** `/console/duty` (CH29): who started and ended which shift, against the plan. Read only; the CSV is written to the audit log. */
export function DutySessionsPage() {
  return <FacilityFrame>{(facility) => <Sessions facility={facility} />}</FacilityFrame>;
}

function Sessions({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId, timeZone, format } = useOrgScope();
  const now = useNow();
  const names = useStaffNames();
  const range = useDayRange(localDay(now, timeZone), "thisWeek");
  const span = rangeSpan(range.range, timeZone);
  const sessions = useDutySessions(orgId, span.fromIso, span.toIso);
  const structure = useStructure(orgId, facility.id);
  const [isExporting, setIsExporting] = useState(false);
  const unitName = (unitId: string) => structure.data?.units.find((unit) => unit.id === unitId)?.name ?? t("common.none");
  /* The organisation's sessions are read once; the page shows those of the chosen facility's units. */
  const rows = (sessions.data?.rows ?? []).filter((session) => !structure.data || structure.data.units.some((unit) => unit.id === session.unitId));
  const nameOf = (session: DutySession) => names.byUser(session.userId, session.nameOnRecord);
  const exportCsv = async (separator: CsvSeparator) => {
    const logged = await logDutyExport(orgId, rows.length);
    if (!logged.ok) return logged;
    const text = toCsv(
      CSV_COLUMNS.map((id) => t(`facility.duty.csv.${id}`)),
      dutyCsvRows(rows, { header: [], name: nameOf, unit: unitName, dateTime: (iso) => toLocalInput(iso, timeZone).replace("T", " "), status: (session) => t(`facility.duty.status.${session.status}`), mark: (mark) => t(`facility.duty.mark.${mark}`) }, now),
      separator,
    );
    downloadCsv(`premuri-${t("facility.duty.csv.file")}-${range.range.from}-${range.range.to}.csv`, text);
    return logged;
  };
  const columns: Column<DutySession>[] = [
    { id: "staff", header: t("facility.duty.columns.staff"), isRowHeader: true, render: (row) => <span className="pc-cell-name">{nameOf(row)}</span> },
    { id: "unit", header: t("facility.fields.unit"), render: (row) => unitName(row.unitId) },
    { id: "planned", header: t("facility.duty.columns.planned"), render: (row) => (row.plannedStart && row.plannedEnd ? `${format.time(row.plannedStart)}–${format.time(row.plannedEnd)}` : <span className="pc-cell-muted">{t("facility.duty.unplanned")}</span>) },
    { id: "started", header: t("facility.duty.columns.started"), render: (row) => format.dateTime(row.startedAt) },
    { id: "ended", header: t("facility.duty.columns.ended"), render: (row) => (row.endedAt ? format.dateTime(row.endedAt) : <Tag tone="success">{t("facility.duty.status.open")}</Tag>) },
    { id: "length", header: t("facility.duty.columns.length"), render: (row) => format.duration(dutyLengthMs(row, now)) },
    { id: "marks", header: t("facility.duty.columns.marks"), render: (row) => marksOf(row).map((mark) => <Tag key={mark} tone="warning">{t(`facility.duty.mark.${mark}`)}</Tag>) },
  ];
  return (
    <section className="pc-card pc-panel" aria-label={t("facility.menu.duty")}>
      <div className="pc-panel__bar">
        <RangeFilter id="duty" state={range} />
        <Button variant="outline" size="sm" disabled={rows.length === 0} onClick={() => setIsExporting(true)}>
          <Download size={16} aria-hidden="true" />
          {t("facility.duty.export")}
        </Button>
      </div>
      {!sessions.data ? (
        sessions.error ? <LoadError error={sessions.error} onRetry={() => void sessions.refetch()} /> : <LoadingState />
      ) : rows.length === 0 ? (
        <EmptyState icon={Timer} title={t("facility.duty.emptyTitle")} body={t("facility.duty.emptyBody")} />
      ) : (
        <>
          {sessions.data.isTruncated ? <Notice tone="info">{t("facility.duty.truncated")}</Notice> : null}
          <DataTable caption={t("facility.menu.duty")} columns={columns} rows={rows} rowKey={(row) => row.id} />
        </>
      )}
      {isExporting ? <CsvDialog title={t("facility.duty.csvTitle")} summary={t("facility.duty.csvSummary", { count: rows.length })} onExport={exportCsv} onClose={() => setIsExporting(false)} /> : null}
    </section>
  );
}
