import { useTranslation } from "react-i18next";
import type { AlertActions } from "../../hooks/useAlertActions";
import type { Formatter } from "../../lib/format";
import { kindOfAlert, nextSort, type OverviewSort, type PanelRow, type SortState } from "../../lib/overviewModel";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import { Button } from "../ui/Button";
import { DataTable, type Column } from "../ui/DataTable";
import { PriorityChip } from "../ui/PriorityChip";
import { Ring } from "../ui/Ring";

interface OverviewTableProps {
  rows: readonly PanelRow[];
  sort: SortState<OverviewSort> | null;
  onSort: (sort: SortState<OverviewSort> | null) => void;
  actions: AlertActions;
  format: Formatter;
  now: Date;
}

const patientHref = (groupId: string): string => `${PATHS.patients}/${groupId}`;

/** The operational table: no medication name, note or place in a row (PRD §5.1). */
export function OverviewTable({ rows, sort, onSort, actions, format, now }: OverviewTableProps) {
  const { t } = useTranslation("console");
  const closed = <span className="pc-cell-muted">{t("overview.closed")}</span>;
  const columns: Column<PanelRow, OverviewSort>[] = [
    { id: "priority", header: t("overview.col.priority"), render: (row) => <PriorityChip kind={row.kinds[0] ?? "ok"} /> },
    { id: "patient", header: t("overview.col.patient"), isRowHeader: true, sortId: "patient", render: (row) => <PatientCell row={row} /> },
    { id: "doses", header: t("overview.col.doses"), render: (row) => (row.hasAccess ? <DoseCell row={row} /> : closed) },
    { id: "checkin", header: t("overview.col.checkin"), render: (row) => (row.hasAccess ? <CheckinCell at={row.lastCheckinAt} format={format} now={now} /> : closed) },
    { id: "visit", header: t("overview.col.visit"), sortId: "visit", render: (row) => (row.hasAccess ? <VisitCell row={row} format={format} now={now} /> : closed) },
    { id: "event", header: t("overview.col.event"), sortId: "event", render: (row) => <EventCell row={row} format={format} now={now} /> },
    { id: "action", header: t("overview.col.action"), isHeaderHidden: true, render: (row) => <ActionCell row={row} actions={actions} /> },
  ];
  return <DataTable caption={t("overview.caption")} columns={columns} rows={rows} rowKey={(row) => row.groupId} sort={sort} onSort={(id) => onSort(nextSort(sort, id))} />;
}

function PatientCell({ row }: { row: PanelRow }) {
  return (
    <span className="pc-cell-name">
      <ConsoleLink className="pc-row-link" to={patientHref(row.groupId)}>
        {row.patientDisplayName}
      </ConsoleLink>
      {row.externalRef ? <span className="pc-cell-sub">{row.externalRef}</span> : null}
    </span>
  );
}

function DoseCell({ row }: { row: PanelRow }) {
  const { t } = useTranslation("console");
  const planned = row.dosesPlanned ?? 0;
  const given = row.dosesGiven ?? 0;
  if (planned === 0) return <span className="pc-cell-muted">{t("overview.noDoses")}</span>;
  return (
    <span className="pc-cell-ring">
      <Ring value={given} total={planned} size={32} stroke={4} />
      <span className="pc-num" aria-label={t("overview.dosesLabel", { given, planned })}>
        {t("overview.doses", { given, planned })}
      </span>
    </span>
  );
}

interface TimedCell { row: PanelRow; format: Formatter; now: Date }

function CheckinCell({ at, format, now }: { at: string | null; format: Formatter; now: Date }) {
  const { t } = useTranslation("console");
  return at ? <span className="pc-num">{format.dayTime(at, now)}</span> : <span className="pc-cell-muted">{t("overview.noCheckin")}</span>;
}

function VisitCell({ row, format, now }: TimedCell) {
  const { t } = useTranslation("console");
  if (row.kinds.includes("visit")) return <span className="pc-cell-warning">{t("overview.missedVisit")}</span>;
  if (row.openVisitCaregiver) return <span>{t("overview.inside", { name: row.openVisitCaregiver })}</span>;
  if (row.nextShiftAt) return <span className="pc-num">{t("overview.nextShift", { time: format.dayTime(row.nextShiftAt, now) })}</span>;
  return <span className="pc-cell-muted">{t("overview.noShift")}</span>;
}

function EventCell({ row, format, now }: TimedCell) {
  const { t } = useTranslation("console");
  if (row.lastAlert) {
    return (
      <span className="pc-num">
        {t("overview.event", { kind: t(`overview.kpi.${kindOfAlert(row.lastAlert.kind)}`), ago: format.ago(row.lastAlert.at, now) })}
      </span>
    );
  }
  return row.oldestEventAt ? <span className="pc-num">{format.ago(row.oldestEventAt, now)}</span> : <span className="pc-cell-muted">{t("common.none")}</span>;
}

function ActionCell({ row, actions }: { row: PanelRow; actions: AlertActions }) {
  const { t } = useTranslation("console");
  const alertId = row.actionAlertId;
  if (!alertId) {
    return (
      <ConsoleLink className="pc-btn pc-btn--ghost pc-btn--sm" to={patientHref(row.groupId)} aria-label={t("overview.openLabel", { name: row.patientDisplayName })}>
        {t("overview.open")}
      </ConsoleLink>
    );
  }
  return (
    <span className="pc-cell-action">
      {actions.failedId === alertId ? <span className="pc-cell-error" role="alert">{t("alerts.failed")}</span> : null}
      <Button variant="soft" size="sm" isLoading={actions.pendingId === alertId} aria-label={t("alerts.acknowledgeLabel", { name: row.patientDisplayName })} onClick={() => void actions.act(alertId, "acknowledge")}>
        {t("alerts.acknowledge")}
      </Button>
    </span>
  );
}
