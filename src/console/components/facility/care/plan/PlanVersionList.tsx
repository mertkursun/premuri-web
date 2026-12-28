import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../../hooks/useOrgScope";
import type { PlanStatus, PlanVersionRow } from "../../../../types/facilityG2bCare";
import { Button } from "../../../ui/Button";
import { DataTable, type Column } from "../../../ui/DataTable";
import { Tag, type TagTone } from "../../../ui/Tag";

const STATUS_TONES: Record<PlanStatus, TagTone> = { draft: "warning", approved: "success", superseded: "neutral", discarded: "neutral" };

/** The approved versions of a resident's plan, newest first as the server sends them. */
export function PlanVersionList({ rows, onView }: { rows: readonly PlanVersionRow[]; onView: (planId: string) => void }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  if (rows.length === 0) return <p className="pc-caption">{t("facility.g2bCare.versions.empty")}</p>;
  const columns: Column<PlanVersionRow>[] = [
    { id: "version", header: t("facility.g2bCare.versions.version"), isRowHeader: true, render: (row) => <span className="pc-num">{t("facility.g2bCare.versions.versionN", { version: row.version })}</span> },
    { id: "status", header: t("facility.g2bCare.versions.status"), render: (row) => <Tag tone={STATUS_TONES[row.status]}>{t(`facility.g2bCare.status.${row.status}`)}</Tag> },
    { id: "approver", header: t("facility.g2bCare.versions.approver"), render: (row) => row.approverName ?? t("facility.meds.unknownPerson") },
    { id: "date", header: t("facility.g2bCare.versions.date"), render: (row) => <span className="pc-num">{row.approvedAt ? format.date(row.approvedAt) : "—"}</span> },
    { id: "items", header: t("facility.g2bCare.versions.items"), render: (row) => <span className="pc-num">{row.itemCount}</span> },
    { id: "actions", header: t("facility.g2.actions"), isHeaderHidden: true, render: (row) => <Button size="sm" variant="outline" onClick={() => onView(row.planId)}>{t("facility.g2bCare.versions.view")}</Button> },
  ];
  return <DataTable caption={t("facility.g2bCare.versions.title")} columns={columns} rows={rows} rowKey={(row) => row.planId} />;
}
