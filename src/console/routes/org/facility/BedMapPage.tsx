import { BedDouble } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { MoveDialog } from "../../../components/facility/MoveDialog";
import { OccupancyBar } from "../../../components/facility/OccupancyBar";
import { UnitBeds } from "../../../components/facility/UnitBeds";
import { FilterSelect } from "../../../components/ui/FilterSelect";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { facilityHref } from "../../../hooks/facility/useFacility";
import { useOverview, useResidents, useStructure } from "../../../hooks/facility/queries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { buildBedMap, freeBeds, totalOf } from "../../../lib/facility/bedMap";
import { canManageStaff } from "../../../lib/staffModel";
import type { Facility, Resident } from "../../../types/facility";
import { FACILITY_PATHS } from "../../facilityPaths";
import { goTo, useConsoleLocation } from "../../location";
import { ConsoleLink } from "../../Redirect";

/** `/console/facility/beds` (CH25): every unit's rooms and beds, with the `?unit=` filter the board's unit cards use. */
export function BedMapPage() {
  return (
    <FacilityFrame>
      {(facility, facilities) => <BedMap facility={facility} facilities={facilities} />}
    </FacilityFrame>
  );
}

function BedMap({ facility, facilities }: { facility: Facility; facilities: readonly Facility[] }) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const { query } = useConsoleLocation();
  const structure = useStructure(orgId, facility.id);
  const residents = useResidents(orgId, facility.id);
  const overview = useOverview(orgId, facility.id);
  const [moving, setMoving] = useState<Resident | null>(null);
  const failed = structure.error ?? residents.error;
  if (!structure.data || !residents.data) {
    return failed ? <LoadError error={failed} onRetry={() => void Promise.all([structure.refetch(), residents.refetch()])} /> : <LoadingState />;
  }
  const map = buildBedMap(structure.data, residents.data);
  const canEdit = canManageStaff(role);
  if (map.length === 0) {
    return (
      <EmptyState
        icon={BedDouble}
        title={t("facility.beds.emptyTitle")}
        body={t(canEdit ? "facility.beds.emptyBody" : "facility.board.emptyBodyReader")}
        action={canEdit ? <ConsoleLink className="pc-btn pc-btn--primary" to={facilityHref(FACILITY_PATHS.structure, facility, facilities)}>{t("facility.structure.addUnit")}</ConsoleLink> : undefined}
      />
    );
  }
  const unitId = map.some((view) => view.unit.id === query.get("unit")) ? query.get("unit") : null;
  const shown = unitId ? map.filter((view) => view.unit.id === unitId) : map;
  const total = totalOf(overview.data ?? []);
  const rowOf = (id: string) => overview.data?.find((row) => row.unitId === id) ?? null;
  return (
    <>
      <div className="pc-panel__bar">
        <FilterSelect id="beds-unit" label={t("facility.fields.unit")} value={unitId} options={map.map((view) => ({ value: view.unit.id, label: view.unit.name }))} allLabel={t("facility.beds.allUnits")} onChange={(id) => goTo(facilityHref(FACILITY_PATHS.beds, facility, facilities, { unit: id }), { replace: true })} />
        {/* One row: the filter on the left, the total and the way to the structure on the right. */}
        <div className="pc-bedmap__end">
          {total && !unitId ? <OccupancyBar row={total} isCompact /> : null}
          {canEdit ? <ConsoleLink className="pc-btn pc-btn--outline" to={`${FACILITY_PATHS.structure}?facility=${facility.id}`}>{t("facility.beds.editStructure")}</ConsoleLink> : null}
        </div>
      </div>
      {shown.map((view) => (
        <UnitBeds
          key={view.unit.id}
          view={view}
          overview={rowOf(view.unit.id)}
          /* A coordinator may move inside their scope; the server decides (NOT_ALLOWED outside it). */
          onMove={setMoving}
          admitHref={canEdit ? (bedId) => facilityHref(FACILITY_PATHS.admit, facility, facilities, { bed: bedId }) : undefined}
        />
      ))}
      {moving ? <MoveDialog facilityId={facility.id} resident={moving} beds={freeBeds(map)} onClose={() => setMoving(null)} /> : null}
    </>
  );
}
