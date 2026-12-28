import { useTranslation } from "react-i18next";
import { CARE_CATEGORIES, type CareResident } from "../../../types/facilityGaps2";
import { Button } from "../../ui/Button";
import { DataTable, type Column } from "../../ui/DataTable";
import { CareCell } from "./CareCell";

interface CareDayTableProps { rows: readonly CareResident[]; isPastDay: boolean; onOpen: (orgPatientId: string) => void }

/** Residents × the four care categories of a day. */
export function CareDayTable({ rows, isPastDay, onOpen }: CareDayTableProps) {
  const { t } = useTranslation("console");
  const columns: Column<CareResident>[] = [
    { id: "resident", header: t("facility.g2.resident"), isRowHeader: true, render: (row) => (<>{row.displayName}<span className="pc-cell-sub">{[row.unitName, row.roomName, row.bedLabel].filter(Boolean).join(" · ")}</span></>) },
    ...CARE_CATEGORIES.map((category): Column<CareResident> => ({ id: category, header: t(`facility.dailyCare.category.${category}`), render: (row) => <CareCell category={category} counts={row.categories[category]} isPastDay={isPastDay} /> })),
    { id: "actions", header: t("facility.g2.actions"), isHeaderHidden: true, render: (row) => <Button size="sm" variant="outline" onClick={() => onOpen(row.orgPatientId)}>{t("facility.dailyCare.open")}</Button> },
  ];
  return <DataTable caption={t("facility.menu.care")} columns={columns} rows={rows} rowKey={(row) => row.orgPatientId} />;
}
