import { useTranslation } from "react-i18next";
import { useResidents } from "../../../hooks/facility/queries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { FilterSelect } from "../../ui/FilterSelect";

interface ResidentFilterProps { id: string; facilityId: string; unitId: string | null; value: string | null; allLabel?: string; onChange: (orgPatientId: string | null) => void }

/** The residents of the facility (of the chosen unit, when one is chosen) as a filter, by name. */
export function ResidentFilter({ id, facilityId, unitId, value, allLabel, onChange }: ResidentFilterProps) {
  const { t, i18n } = useTranslation("console");
  const { orgId } = useOrgScope();
  const residents = useResidents(orgId, facilityId);
  const options = (residents.data ?? [])
    .filter((resident) => unitId === null || resident.unitId === unitId || resident.orgPatientId === value)
    .map((resident) => ({ value: resident.orgPatientId, label: resident.displayName }))
    .sort((a, b) => a.label.localeCompare(b.label, i18n.language));
  return <FilterSelect id={id} label={t("facility.meds.resident")} value={value} options={options} allLabel={allLabel ?? t("facility.meds.allResidents")} onChange={onChange} />;
}
