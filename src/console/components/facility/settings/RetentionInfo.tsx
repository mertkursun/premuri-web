import { useTranslation } from "react-i18next";
import { useRetentionSummary } from "../../../hooks/facility/g2bSettingsQueries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { canManageStaff } from "../../../lib/staffModel";
import { RETENTION_KINDS, type RetentionKind } from "../../../services/facility/familySummary";
import { DataTable, type Column } from "../../ui/DataTable";
import { Tag } from "../../ui/Tag";

interface Line { kind: RetentionKind; months: number }

/** How long the clinical records are kept (CARE-HOME-API §13.11). Read-only; nothing is drawn where the server has no answer. */
export function RetentionInfo() {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const summary = useRetentionSummary(orgId, canManageStaff(role));
  if (!summary.data) return null;
  const rows = RETENTION_KINDS.flatMap((kind): Line[] => { const months = summary.data.months[kind]; return months === undefined ? [] : [{ kind, months }]; });
  const columns: Column<Line>[] = [
    { id: "kind", header: t("facility.g2b.retention.record"), isRowHeader: true, render: (row) => t(`facility.g2b.retention.kinds.${row.kind}`) },
    { id: "months", header: t("facility.g2b.retention.period"), render: (row) => <span className="pc-num">{t("settings.retention.months", { count: row.months })}</span> },
  ];
  return (
    <section className="pc-card pc-panel pc-g2b-retention" aria-labelledby="retention-info-title">
      <div className="pc-g2b-switch pc-g2b-retention__head">
        <h2 className="pc-subtitle" id="retention-info-title">{t("facility.g2b.retention.title")}</h2>
        <Tag tone={summary.data.isPruneEnabled ? "success" : "neutral"}>{t(summary.data.isPruneEnabled ? "facility.g2b.retention.pruneOn" : "facility.g2b.retention.pruneOff")}</Tag>
      </div>
      <DataTable caption={t("facility.g2b.retention.title")} columns={columns} rows={rows} rowKey={(row) => row.kind} />
    </section>
  );
}
