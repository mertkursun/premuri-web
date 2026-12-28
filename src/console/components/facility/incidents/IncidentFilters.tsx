import { useTranslation } from "react-i18next";
import { INCIDENT_KINDS, INCIDENT_STATUSES, type IncidentKind, type IncidentQuery, type IncidentStatus } from "../../../types/facilityGaps2";
import { FilterSelect } from "../../ui/FilterSelect";
import { DayPick } from "../DayPick";
import { UnitFilter } from "../meds/MedsBits";

interface IncidentFiltersProps { query: IncidentQuery; today: string; facilityId: string; onChange: (query: IncidentQuery) => void }

/** Range, unit, kind and status of the incident list. */
export function IncidentFilters({ query, today, facilityId, onChange }: IncidentFiltersProps) {
  const { t } = useTranslation("console");
  return (
    <div className="pc-filters">
      <DayPick id="incidents-from" label={t("facility.g2.from")} value={query.from} max={query.to} onChange={(from) => onChange({ ...query, from })} />
      <DayPick id="incidents-to" label={t("facility.g2.to")} value={query.to} min={query.from} max={today} onChange={(to) => onChange({ ...query, to })} />
      <UnitFilter id="incidents-unit" facilityId={facilityId} value={query.unitId} onChange={(unitId) => onChange({ ...query, unitId })} />
      <FilterSelect id="incidents-kind" label={t("facility.incidents.columns.kind")} value={query.kind} allLabel={t("facility.incidents.allKinds")} options={INCIDENT_KINDS.map((value) => ({ value, label: t(`facility.incidents.kind.${value}`) }))} onChange={(kind) => onChange({ ...query, kind: kind as IncidentKind | null })} />
      <FilterSelect id="incidents-status" label={t("facility.incidents.columns.status")} value={query.status} allLabel={t("facility.incidents.allStatuses")} options={INCIDENT_STATUSES.map((value) => ({ value, label: t(`facility.incidents.status.${value}`) }))} onChange={(status) => onChange({ ...query, status: status as IncidentStatus | null })} />
    </div>
  );
}
