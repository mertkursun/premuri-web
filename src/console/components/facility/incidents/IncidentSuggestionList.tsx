import { useTranslation } from "react-i18next";
import { incidentSuggestionKeys } from "../../../hooks/facility/incidentSuggestionQueries";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { dismissIncidentSuggestion } from "../../../services/facility/incidentSuggestions";
import type { IncidentSuggestion } from "../../../types/facilityG2bIncidents";
import { Button } from "../../ui/Button";
import { DataTable, type Column } from "../../ui/DataTable";
import { OrgErrorNotice } from "../../ui/states";

interface IncidentSuggestionListProps { facilityId: string; rows: readonly IncidentSuggestion[]; onDraft: (suggestion: IncidentSuggestion) => void }

/** Dose conflicts an incident is suggested for: who and when, nothing of the medication. */
export function IncidentSuggestionList({ facilityId, rows, onDraft }: IncidentSuggestionListProps) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const { run, isPending, error } = useOrgAction();
  const dismiss = (conflictId: string) => void run(() => dismissIncidentSuggestion(conflictId), [incidentSuggestionKeys.list(orgId, facilityId)]);
  const columns: Column<IncidentSuggestion>[] = [
    { id: "resident", header: t("facility.g2.resident"), isRowHeader: true, render: (row) => row.residentName },
    { id: "unit", header: t("facility.fields.unit"), render: (row) => row.unitName ?? <span className="pc-cell-muted">{t("facility.g2bIncidents.suggest.noUnit")}</span> },
    { id: "when", header: t("facility.g2bIncidents.suggest.when"), render: (row) => <span className="pc-num">{format.dateTime(row.receivedAt)}</span> },
    {
      id: "actions", header: t("facility.g2.actions"), isHeaderHidden: true,
      render: (row) => (
        <div className="pc-actions">
          <Button size="sm" variant="outline" data-conflict={row.conflictId} onClick={() => onDraft(row)}>{t("facility.g2bIncidents.suggest.draft")}</Button>
          <Button size="sm" variant="ghost" disabled={isPending} onClick={() => dismiss(row.conflictId)}>{t("facility.g2bIncidents.suggest.dismiss")}</Button>
        </div>
      ),
    },
  ];
  return (
    <>
      {error ? <OrgErrorNotice error={error} /> : null}
      <DataTable caption={t("facility.g2bIncidents.suggest.caption")} columns={columns} rows={rows} rowKey={(row) => row.conflictId} />
    </>
  );
}
