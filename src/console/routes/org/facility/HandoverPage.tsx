import { NotebookPen } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { HandoverFeed } from "../../../components/facility/meds/HandoverFeed";
import { RefreshButton } from "../../../components/facility/meds/MedsBits";
import { PickSelect } from "../../../components/facility/PickSelect";
import { DataTable, type Column } from "../../../components/ui/DataTable";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { Tag } from "../../../components/ui/Tag";
import { useHandover } from "../../../hooks/facility/medQueries";
import { useStructure } from "../../../hooks/facility/queries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import type { Facility } from "../../../types/facility";
import type { HandoverSession } from "../../../types/facilityMeds";

/** `/console/handover` (CH57): a unit's handover notes and who on duty has read them. The console writes no note. */
export function HandoverPage() {
  return <FacilityFrame>{(facility) => <HandoverOf key={facility.id} facility={facility} />}</FacilityFrame>;
}

function HandoverOf({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const structure = useStructure(orgId, facility.id);
  const [chosen, setChosen] = useState<string | null>(null);
  const units = (structure.data?.units ?? []).filter((unit) => !unit.isArchived);
  const unitId = units.some((unit) => unit.id === chosen) ? chosen : (units[0]?.id ?? null);
  const handover = useHandover(orgId, unitId);
  if (!structure.data) return structure.error ? <LoadError error={structure.error} onRetry={() => void structure.refetch()} /> : <LoadingState />;
  if (unitId === null) return <EmptyState icon={NotebookPen} title={t("facility.meds.handover.noUnitTitle")} body={t("facility.meds.handover.noUnitBody")} />;
  const columns: Column<HandoverSession>[] = [
    { id: "person", header: t("facility.meds.handover.columns.person"), isRowHeader: true, render: (row) => <span className="pc-cell-name">{row.displayName ?? t("facility.meds.unknownPerson")}</span> },
    { id: "started", header: t("facility.meds.handover.columns.started"), render: (row) => <span className="pc-num">{format.dateTime(row.startedAt)}</span> },
    { id: "read", header: t("facility.meds.handover.columns.read"), render: (row) => (row.ackedThrough ? <span className="pc-num">{format.dateTime(row.ackedThrough)}</span> : <Tag tone="warning">{t("facility.meds.handover.notRead")}</Tag>) },
  ];
  return (
    <section className="pc-card pc-panel" aria-label={t("facility.menu.handover")}>
      <div className="pc-panel__bar">
        <PickSelect id="handover-unit" label={t("facility.fields.unit")} value={unitId} options={units.map((unit) => ({ value: unit.id, label: unit.name }))} onChange={setChosen} />
        <RefreshButton isBusy={handover.isFetching} onRefresh={() => void handover.refetch()} />
      </div>
      <p className="pc-caption pc-meds__notice">{t("facility.meds.handover.readOnly")}</p>
      {!handover.data ? (
        handover.error ? <LoadError error={handover.error} onRetry={() => void handover.refetch()} /> : <LoadingState />
      ) : (
        <div className="pc-handover">
          <HandoverFeed handover={handover.data} />
          <div>
            <h3 className="pc-meds__subtitle">{t("facility.meds.handover.readTitle")}</h3>
            {handover.data.sessions.length === 0 ? <p className="pc-caption">{t("facility.meds.handover.noSessions")}</p> : <DataTable caption={t("facility.meds.handover.readTitle")} columns={columns} rows={handover.data.sessions} rowKey={(row) => `${row.userId}-${row.startedAt}`} />}
          </div>
        </div>
      )}
    </section>
  );
}
