import { Download, Timer, TimerOff, UserX } from "lucide-react";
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
import { useDutySessions, useMissedShifts, useStructure } from "../../../hooks/facility/queries";
import { useDayRange } from "../../../hooks/useDayRange";
import { useNow } from "../../../hooks/useNow";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { useStaffNames } from "../../../hooks/useStaffNames";
import { toCsv, type CsvSeparator } from "../../../lib/csv";
import { rangeSpan } from "../../../lib/dateRange";
import { downloadCsv } from "../../../lib/download";
import { dutyCsvRows, dutyLengthMs, dutyRows, isOverrun, missedCsvRow, rowMarks, type DutyRow } from "../../../lib/facility/duty";
import { localDay } from "../../../lib/format";
import { toLocalInput } from "../../../lib/visitsModel";
import { logDutyExport } from "../../../services/facility/duty";
import type { Facility } from "../../../types/facility";

const CSV_COLUMNS = ["staff", "unit", "plannedStart", "plannedEnd", "started", "ended", "minutes", "status", "marks"] as const;

/**
 * `/console/duty` (CH29): who started and ended which shift, against the plan, and the planned shifts nobody started.
 * Read only; the CSV is written to the audit log.
 */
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
  const missed = useMissedShifts(orgId, facility.id, span.fromIso, span.toIso);
  const structure = useStructure(orgId, facility.id);
  const [isExporting, setIsExporting] = useState(false);
  const unitName = (unitId: string) => structure.data?.units.find((unit) => unit.id === unitId)?.name ?? t("common.none");
  /* The organisation's sessions are read once; the page shows those of the chosen facility's units. */
  const ofFacility = (sessions.data?.rows ?? []).filter((session) => !structure.data || structure.data.units.some((unit) => unit.id === session.unitId));
  const rows = dutyRows(ofFacility, missed.data ?? []);
  /* A shift nobody started carries no name: the staff list answers, or the neutral label. */
  const nameOf = (row: Pick<DutyRow, "userId" | "nameOnRecord">) => names.byUser(row.userId, row.nameOnRecord);
  const exportCsv = async (separator: CsvSeparator) => {
    const logged = await logDutyExport(orgId, rows.length);
    if (!logged.ok) return logged;
    const dateTime = (iso: string) => toLocalInput(iso, timeZone).replace("T", " ");
    const notStarted = t("facility.duty.mark.not_started");
    const cells = rows.flatMap((row) =>
      row.session
        ? dutyCsvRows([row.session], { header: [], name: nameOf, unit: unitName, dateTime, status: (session) => t(`facility.duty.status.${session.status}`), mark: (mark) => t(`facility.duty.mark.${mark}`) }, now)
        : [missedCsvRow(row, { name: nameOf, unit: unitName, dateTime, status: notStarted, mark: notStarted })],
    );
    const text = toCsv(CSV_COLUMNS.map((id) => t(`facility.duty.csv.${id}`)), cells, separator);
    downloadCsv(`premuri-${t("facility.duty.csv.file")}-${range.range.from}-${range.range.to}.csv`, text);
    return logged;
  };
  const none = <span className="pc-cell-muted">{t("common.none")}</span>;
  const columns: Column<DutyRow>[] = [
    { id: "staff", header: t("facility.duty.columns.staff"), isRowHeader: true, render: (row) => <span className="pc-cell-name">{nameOf(row)}</span> },
    { id: "unit", header: t("facility.fields.unit"), render: (row) => unitName(row.unitId) },
    { id: "planned", header: t("facility.duty.columns.planned"), render: (row) => (row.plannedStart && row.plannedEnd ? `${format.time(row.plannedStart)}–${format.time(row.plannedEnd)}` : <span className="pc-cell-muted">{t("facility.duty.unplanned")}</span>) },
    { id: "started", header: t("facility.duty.columns.started"), render: (row) => (row.session ? format.dateTime(row.session.startedAt) : none) },
    { id: "ended", header: t("facility.duty.columns.ended"), render: (row) => (!row.session ? none : row.session.endedAt ? format.dateTime(row.session.endedAt) : isOverrun(row.session, now) ? <Tag tone="warning"><TimerOff size={14} aria-hidden="true" />{t("facility.duty.overrun")}</Tag> : <Tag tone="success">{t("facility.duty.status.open")}</Tag>) },
    { id: "length", header: t("facility.duty.columns.length"), render: (row) => (row.session ? format.duration(dutyLengthMs(row.session, now)) : none) },
    { id: "marks", header: t("facility.duty.columns.marks"), render: (row) => rowMarks(row).map((mark) => <Tag key={mark} tone="warning">{mark === "not_started" ? <UserX size={14} aria-hidden="true" /> : null}{t(`facility.duty.mark.${mark}`)}</Tag>) },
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
      {missed.error ? (
        <Notice tone="info" action={<button type="button" className="pc-link" onClick={() => void missed.refetch()}>{t("common.retry")}</button>}>{t("facility.duty.missedUnread")}</Notice>
      ) : null}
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
