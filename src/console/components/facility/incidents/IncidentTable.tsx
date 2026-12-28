import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import type { IncidentRow } from "../../../types/facilityGaps2";
import { Button } from "../../ui/Button";
import { DataTable, type Column } from "../../ui/DataTable";
import { Tag } from "../../ui/Tag";
import { SEVERITY_TONES } from "./tones";

/** Incidents, newest first. No description here: it is read in the detail, which writes its own audit row. */
export function IncidentTable({ rows, onOpen }: { rows: readonly IncidentRow[]; onOpen: (id: string) => void }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const columns: Column<IncidentRow>[] = [
    { id: "when", header: t("facility.incidents.columns.when"), render: (row) => <span className="pc-num">{format.dateTime(row.occurredAt)}</span> },
    { id: "resident", header: t("facility.g2.resident"), isRowHeader: true, render: (row) => (<>{row.residentName}{row.unitName ? <span className="pc-cell-sub">{row.unitName}</span> : null}</>) },
    { id: "kind", header: t("facility.incidents.columns.kind"), render: (row) => (<>{t(`facility.incidents.kind.${row.kind}`)}<span className="pc-cell-sub">{t(`facility.incidents.place.${row.placeCode}`)}</span></>) },
    { id: "severity", header: t("facility.incidents.columns.severity"), render: (row) => <Tag tone={SEVERITY_TONES[row.severity]}>{t(`facility.incidents.severity.${row.severity}`)}</Tag> },
    { id: "status", header: t("facility.incidents.columns.status"), render: (row) => <Tag tone={row.status === "open" ? "warning" : "success"}>{t(`facility.incidents.status.${row.status}`)}</Tag> },
    { id: "notified", header: t("facility.incidents.columns.notified"), render: (row) => (row.notified.length === 0 ? <span className="pc-cell-muted">{t("facility.incidents.nobodyNotified")}</span> : row.notified.map((code) => t(`facility.incidents.notified.${code}`)).join(", ")) },
    { id: "reporter", header: t("facility.incidents.columns.reporter"), render: (row) => row.reporterName ?? t("facility.meds.unknownPerson") },
    { id: "actions", header: t("facility.g2.actions"), isHeaderHidden: true, render: (row) => <Button size="sm" variant="outline" data-incident={row.id} onClick={() => onOpen(row.id)}>{t("facility.incidents.open")}</Button> },
  ];
  return <DataTable caption={t("facility.menu.incidents")} columns={columns} rows={rows} rowKey={(row) => row.id} />;
}
