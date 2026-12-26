import { useTranslation } from "react-i18next";
import { useResidents, useStructure } from "../../../hooks/facility/queries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { buildBedMap, freeBeds } from "../../../lib/facility/bedMap";
import { SelectField } from "../../ui/SelectField";
import { LoadError, LoadingState } from "../../ui/states";

interface BedStepProps { facilityId: string; bedId: string; error: string | null; onChange: (bedId: string) => void }

/** The bed: only usable, empty beds can be chosen. Without a bed the resident is recorded and placed later from the bed map. */
export function BedStep({ facilityId, bedId, error, onChange }: BedStepProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const structure = useStructure(orgId, facilityId);
  const residents = useResidents(orgId, facilityId);
  const failed = structure.error ?? residents.error;
  if (!structure.data || !residents.data) return failed ? <LoadError error={failed} onRetry={() => void Promise.all([structure.refetch(), residents.refetch()])} /> : <LoadingState />;
  const beds = freeBeds(buildBedMap(structure.data, residents.data));
  return (
    <>
      <SelectField
        id="admit-bed"
        label={t("facility.admit.bed.label")}
        value={beds.some((bed) => bed.bedId === bedId) ? bedId : ""}
        options={[{ value: "", label: t("facility.admit.bed.later") }, ...beds.map((bed) => ({ value: bed.bedId, label: `${bed.unitName} · ${bed.plate}` }))]}
        hint={t("facility.admit.bed.hint", { count: beds.length })}
        error={error}
        onChange={onChange}
      />
      {beds.length === 0 ? <p className="pc-cell-warning">{t("facility.move.noFreeBed")}</p> : null}
    </>
  );
}
