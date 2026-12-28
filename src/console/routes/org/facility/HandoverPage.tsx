import { NotebookPen } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { HandoverAutoList, HandoverFeed } from "../../../components/facility/meds/HandoverFeed";
import { RefreshButton } from "../../../components/facility/meds/MedsBits";
import { PickSelect } from "../../../components/facility/PickSelect";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { Tag } from "../../../components/ui/Tag";
import { useHandover } from "../../../hooks/facility/medQueries";
import { useStructure } from "../../../hooks/facility/queries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import type { Facility } from "../../../types/facility";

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
          <aside className="pc-handover__aside">
            <HandoverAutoList handover={handover.data} />
            <section className="pc-handover__side" aria-labelledby="handover-read-title">
              <h3 className="pc-meds__subtitle" id="handover-read-title">{t("facility.meds.handover.readTitle")}</h3>
              {handover.data.sessions.length === 0 ? (
                <p className="pc-caption">{t("facility.meds.handover.noSessions")}</p>
              ) : (
                <ul className="pc-handover__auto">
                  {handover.data.sessions.map((row) => (
                    <li key={`${row.userId}-${row.startedAt}`}>
                      <span className="pc-handover__reader">
                        <strong>{row.displayName ?? t("facility.meds.unknownPerson")}</strong>
                        {row.ackedThrough ? <Tag tone="success">{t("facility.meds.handover.columns.read")}</Tag> : <Tag tone="warning">{t("facility.meds.handover.notRead")}</Tag>}
                      </span>
                      <span className="pc-caption pc-num">
                        {t("facility.meds.handover.columns.started")}: {format.dateTime(row.startedAt)}
                        {row.ackedThrough ? ` · ${t("facility.meds.handover.columns.read")}: ${format.dateTime(row.ackedThrough)}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      )}
    </section>
  );
}
