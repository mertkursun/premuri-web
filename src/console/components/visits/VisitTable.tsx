import { useTranslation } from "react-i18next";
import type { Formatter } from "../../lib/format";
import { visitLength } from "../../lib/visitsModel";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import type { OrgVisit } from "../../types/org";
import { Button } from "../ui/Button";
import { DataTable, type Column } from "../ui/DataTable";
import { Tag } from "../ui/Tag";

interface VisitTableProps {
  visits: readonly OrgVisit[];
  format: Formatter;
  now: Date;
  onCorrect: (visit: OrgVisit) => void;
  onHistory: (visit: OrgVisit) => void;
  /** Opens the task marks of a visit (gaps plan 2); without it the button is not drawn. */
  onTasks?: (visit: OrgVisit) => void;
}

export function VisitTable({ visits, format, now, onCorrect, onHistory, onTasks }: VisitTableProps) {
  const { t } = useTranslation("console");
  const none = <span className="pc-cell-muted">{t("common.none")}</span>;
  const patientOf = (visit: OrgVisit) => visit.patientName ?? t("schedule.unknownPatient");
  const length = (visit: OrgVisit) => visitLength(visit, now);
  const outTime = (visit: OrgVisit) => (visit.checkOutAt ? (format.date(visit.checkOutAt) === format.date(visit.checkInAt) ? format.time(visit.checkOutAt) : format.dateTime(visit.checkOutAt)) : null);
  const columns: Column<OrgVisit>[] = [
    { id: "day", header: t("visits.col.day"), render: (visit) => <span className="pc-num">{format.date(visit.checkInAt)}</span> },
    { id: "patient", header: t("visits.col.patient"), isRowHeader: true, render: (visit) => (visit.groupId ? <ConsoleLink className="pc-row-link" to={`${PATHS.patients}/${visit.groupId}`}>{patientOf(visit)}</ConsoleLink> : patientOf(visit)) },
    { id: "carer", header: t("visits.col.carer"), render: (visit) => <span className="pc-visits__carer">{visit.caregiverName}</span> },
    { id: "in", header: t("visits.col.in"), render: (visit) => <span className="pc-num">{format.time(visit.checkInAt)}</span> },
    { id: "out", header: t("visits.col.out"), render: (visit) => <span className="pc-num">{outTime(visit) ?? none}</span> },
    { id: "length", header: t("visits.col.length"), render: (visit) => <span className="pc-num">{length(visit) === null ? none : format.duration(length(visit) ?? 0)}</span> },
    { id: "distance", header: t("visits.col.distance"), render: (visit) => <span className="pc-num">{visit.distanceInM === null ? none : t("visits.meters", { count: Math.round(visit.distanceInM) })}</span> },
    {
      id: "marks",
      header: t("visits.col.marks"),
      render: (visit) => (
        <span className="pc-actions pc-nowrap">
          {visit.status === "open" ? <Tag tone="success">{t("visit.status.open")}</Tag> : null}
          {visit.status === "auto_closed" ? <Tag tone="warning">{t("visit.status.auto_closed")}</Tag> : null}
          {visit.status === "voided" ? <Tag>{t("visit.status.voided")}</Tag> : null}
          {visit.isOffline ? <Tag>{t("visits.mark.offline")}</Tag> : null}
          {visit.locationIn === "unavailable" || visit.locationOut === "unavailable" ? <Tag>{t("visits.mark.noLocation")}</Tag> : null}
          {visit.shiftId === null ? <Tag>{t("visits.mark.noShift")}</Tag> : null}
          {visit.isCorrected ? <button type="button" className="pc-link" aria-label={t("visits.historyOf", { patient: patientOf(visit), day: format.date(visit.checkInAt) })} onClick={() => onHistory(visit)}>{t("visit.corrected")}</button> : null}
        </span>
      ),
    },
    {
      id: "action",
      header: t("visits.col.action"),
      isHeaderHidden: true,
      render: (visit) => (
        <span className="pc-cell-action">
          {onTasks ? <Button variant="ghost" size="sm" aria-label={t("visitTasks.openOf", { patient: patientOf(visit), day: format.date(visit.checkInAt) })} onClick={() => onTasks(visit)}>{t("visitTasks.open")}</Button> : null}
          <Button variant={visit.status === "auto_closed" && !visit.isCorrected ? "soft" : "ghost"} size="sm" aria-label={t("visits.correctOf", { patient: patientOf(visit), day: format.date(visit.checkInAt) })} onClick={() => onCorrect(visit)}>{t("visits.correct")}</Button>
        </span>
      ),
    },
  ];
  return <DataTable caption={t("menu.items.visits")} columns={columns} rows={visits} rowKey={(visit) => visit.id} />;
}
