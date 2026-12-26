import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStructure } from "../../../hooks/facility/queries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { placeLabel } from "../../../lib/facility/orderForm";
import type { Place } from "../../../types/facilityMeds";
import { Button } from "../../ui/Button";
import { FilterSelect } from "../../ui/FilterSelect";

/** The line every medication page carries under its bar (DESIGN-CARE-HOME §4.9): always there, never a banner. */
export function MedsNotice() {
  const { t } = useTranslation("console");
  return <p className="pc-caption pc-meds__notice">{t("facility.meds.notice")}</p>;
}

/** The units of the facility as a filter; "all units" asks the server without a unit. */
export function UnitFilter({ id, facilityId, value, onChange }: { id: string; facilityId: string; value: string | null; onChange: (unitId: string | null) => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const structure = useStructure(orgId, facilityId);
  const units = (structure.data?.units ?? []).filter((unit) => !unit.isArchived || unit.id === value);
  return <FilterSelect id={id} label={t("facility.fields.unit")} value={value} options={units.map((unit) => ({ value: unit.id, label: unit.name }))} allLabel={t("facility.meds.allUnits")} onChange={onChange} />;
}

/** Asks the server again. The reads of these pages write an audit row, so nothing refreshes by itself. */
export function RefreshButton({ isBusy, onRefresh }: { isBusy: boolean; onRefresh: () => void }) {
  const { t } = useTranslation("console");
  return (
    <Button variant="outline" size="sm" className="pc-noprint" isLoading={isBusy} onClick={onRefresh}>
      <RefreshCw size={16} aria-hidden="true" />
      {t("facility.meds.refresh")}
    </Button>
  );
}

/** A resident's name over where they stay. */
export function ResidentCell({ name, place }: { name: string; place: Place }) {
  const { t } = useTranslation("console");
  return (
    <>
      <span className="pc-cell-name">{name}</span>
      <span className="pc-caption pc-meds__sub">{placeLabel(place) ?? t("facility.meds.noBed")}</span>
    </>
  );
}

/** A medication's name over its dose (and, where given, its times of day). */
export function MedicationCell({ name, dosage, times = [] }: { name: string; dosage: string | null; times?: readonly string[] }) {
  const sub = [dosage, times.length > 0 ? times.join(" · ") : null].filter((part): part is string => part !== null).join(" — ");
  return (
    <>
      <span>{name}</span>
      {sub ? <span className="pc-caption pc-meds__sub pc-num">{sub}</span> : null}
    </>
  );
}
