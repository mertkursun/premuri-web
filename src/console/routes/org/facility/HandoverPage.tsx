import { NotebookPen } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { HandoverSummaryButton } from "../../../components/ai/handover/HandoverSummaryButton";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { HandoverAutoList, HandoverFeed } from "../../../components/facility/meds/HandoverFeed";
import { RefreshButton } from "../../../components/facility/meds/MedsBits";
import { PickSelect } from "../../../components/facility/PickSelect";
import { Segment } from "../../../components/ui/Segment";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { Tag } from "../../../components/ui/Tag";
import { useHandover } from "../../../hooks/facility/medQueries";
import { useStructure } from "../../../hooks/facility/queries";
import { useAiState } from "../../../hooks/useConsoleAi";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { AI_NS } from "../../../i18n/ns";
import { healthAccess } from "../../../lib/healthAi/access";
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
  const [hours, setHours] = useState<"12" | "24">("12");
  const hasSummary = healthAccess(useAiState().data, "handover") !== "hidden";
  const ai = useTranslation(AI_NS).t;
  if (!structure.data) return structure.error ? <LoadError error={structure.error} onRetry={() => void structure.refetch()} /> : <LoadingState />;
  if (unitId === null) return <EmptyState icon={NotebookPen} title={t("facility.meds.handover.noUnitTitle")} body={t("facility.meds.handover.noUnitBody")} />;
  return (
    <section className="pc-card pc-panel" aria-label={t("facility.menu.handover")}>
      <div className="pc-panel__bar">
        <PickSelect id="handover-unit" label={t("facility.fields.unit")} value={unitId} options={units.map((unit) => ({ value: unit.id, label: unit.name }))} onChange={setChosen} />
        {hasSummary ? (
          <>
            <Segment label={ai("handover.periodLabel")} value={hours} options={[{ value: "12", label: ai("handover.hours12") }, { value: "24", label: ai("handover.hours24") }]} onChange={setHours} />
            <HandoverSummaryButton
              key={unitId}
              unitId={unitId}
              patientId={null}
              hours={hours === "12" ? 12 : 24}
              name={units.find((unit) => unit.id === unitId)?.name ?? ""}
              authorOf={(noteId) => handover.data?.notes.find((note) => note.id === noteId)?.authorName ?? null}
            />
          </>
        ) : null}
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
