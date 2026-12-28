import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import type { VisitorEntry } from "../../../types/facilityGaps2";
import { Button } from "../../ui/Button";
import { DataTable, type Column } from "../../ui/DataTable";
import { Tag } from "../../ui/Tag";

interface VisitorTableProps { rows: readonly VisitorEntry[]; hasDates: boolean; busyId: string | null; onCheckOut: (entry: VisitorEntry) => void }

/** The visitor log of a day (or everybody inside): who came to whom, when, and the exit button of an open visit. */
export function VisitorTable({ rows, hasDates, busyId, onCheckOut }: VisitorTableProps) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const when = (iso: string) => (hasDates ? format.dateTime(iso) : format.time(iso));
  /* Drawn only when the server says where a row was recorded (§13.9). */
  const hasSource = rows.some((row) => row.source !== null);
  const columns: Column<VisitorEntry>[] = [
    { id: "visitor", header: t("facility.visitors.columns.visitor"), isRowHeader: true, render: (row) => (<>{row.visitorName}{row.relation ? <span className="pc-cell-sub">{row.relation}</span> : null}</>) },
    { id: "resident", header: t("facility.visitors.columns.resident"), render: (row) => (<>{row.residentName}<span className="pc-cell-sub">{[row.unitName, row.roomName].filter(Boolean).join(" · ")}</span></>) },
    { id: "in", header: t("facility.visitors.columns.in"), render: (row) => <span className="pc-num">{when(row.checkedInAt)}</span> },
    {
      id: "out",
      header: t("facility.visitors.columns.out"),
      render: (row) => {
        if (row.isOpen) return <Tag tone="primary">{t("facility.visitors.inside")}</Tag>;
        if (row.isAutoClosed || !row.checkedOutAt) return <Tag tone="warning">{t("facility.visitors.autoClosed")}</Tag>;
        return <span className="pc-num">{when(row.checkedOutAt)}</span>;
      },
    },
    ...(hasSource ? [{ id: "source", header: t("facility.g2b.visitorDesk.source"), render: (row: VisitorEntry) => (<>{row.source ? t(`facility.g2b.visitorDesk.sources.${row.source}`) : t("common.none")}{row.recordedByName ? <span className="pc-cell-sub">{row.recordedByName}</span> : null}</>) }] : []),
    {
      id: "actions",
      header: t("facility.g2.actions"),
      isHeaderHidden: true,
      render: (row) => (row.isOpen ? <Button size="sm" variant="outline" isLoading={busyId === row.id} disabled={busyId !== null} onClick={() => onCheckOut(row)}>{t("facility.visitors.checkOut")}</Button> : null),
    },
  ];
  return <DataTable caption={t("facility.menu.visitors")} columns={columns} rows={rows} rowKey={(row) => row.id} />;
}
