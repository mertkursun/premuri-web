import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useResidentAssessments } from "../../../hooks/facility/assessmentQueries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import type { AssessmentRow } from "../../../types/facilityG2bAssess";
import "../../../styles/g2bAssess.css";
import { RefreshButton } from "../meds/MedsBits";
import { Button } from "../../ui/Button";
import { DataTable, type Column } from "../../ui/DataTable";
import { Tag } from "../../ui/Tag";
import { AssessmentFillDialog } from "./AssessmentFillDialog";
import { AssessmentView } from "./AssessmentView";

/**
 * A resident's assessments, for the resident drawer. Draws nothing while the answer is on its way, on a server without
 * the feature, after a failed read and while the facility's switch is off.
 */
export function ResidentAssessmentList({ orgPatientId, residentName }: { orgPatientId: string; residentName: string }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const list = useResidentAssessments(orgId, orgPatientId);
  const [isFilling, setIsFilling] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  if (!list.data?.isEnabled) return null;
  const columns: Column<AssessmentRow>[] = [
    /* Four columns fit the resident dialog: when and by whom go under the form's name, the state beside the action. */
    {
      id: "form",
      header: t("facility.g2bAssess.resident.columns.form"),
      isRowHeader: true,
      render: (row) => (
        <>
          {t("facility.g2bAssess.formName", { title: row.formTitle, version: row.formVersion })}
          <span className="pc-cell-sub pc-num">
            <span>{format.dateTime(row.assessedAt)}</span>
            {" · "}
            <span>{row.assessorName ?? t("facility.meds.unknownPerson")}</span>
          </span>
        </>
      ),
    },
    { id: "score", header: t("facility.g2bAssess.resident.columns.score"), render: (row) => <span className="pc-num">{t("facility.g2bAssess.resident.scoreValue", { total: row.totalScore, max: row.maxScore })}</span> },
    { id: "band", header: t("facility.g2bAssess.resident.columns.band"), render: (row) => row.bandLabel ?? t("facility.g2bAssess.none") },
    {
      id: "actions",
      header: t("facility.g2.actions"),
      isHeaderHidden: true,
      render: (row) => (
        <span className="pc-assess-rowend">
          {row.isVoided ? <Tag tone="danger">{t("facility.g2bAssess.resident.voided")}</Tag> : null}
          <Button variant="ghost" size="sm" onClick={() => setViewing(row.id)}>{t("facility.g2bAssess.resident.view")}</Button>
        </span>
      ),
    },
  ];
  return (
    <section className="pc-g2-section" aria-labelledby="assess-resident-title">
      <div className="pc-assess-head">
        <h3 id="assess-resident-title">{t("facility.g2bAssess.resident.title")}</h3>
        <div className="pc-actions">
          <RefreshButton isBusy={list.isFetching} onRefresh={() => void list.refetch()} />
          <Button size="sm" onClick={() => setIsFilling(true)}>
            <Plus size={16} aria-hidden="true" />
            {t("facility.g2bAssess.resident.new")}
          </Button>
        </div>
      </div>
      {list.data.items.length === 0 ? <p className="pc-caption">{t("facility.g2bAssess.resident.empty")}</p> : <DataTable caption={t("facility.g2bAssess.resident.caption", { name: residentName })} columns={columns} rows={list.data.items} rowKey={(row) => row.id} />}
      {isFilling ? <AssessmentFillDialog orgPatientId={orgPatientId} residentName={residentName} onClose={() => setIsFilling(false)} /> : null}
      {viewing ? <AssessmentView assessmentId={viewing} onClose={() => setViewing(null)} /> : null}
    </section>
  );
}
