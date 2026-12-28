import { BookLock } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { ControlledBook } from "../../../components/facility/meds/ControlledBook";
import { ControlledTable } from "../../../components/facility/meds/ControlledTable";
import { ControlledPrnPanel } from "../../../components/facility/meds/ControlledPrnPanel";
import { MedsNotice, RefreshButton, UnitFilter } from "../../../components/facility/meds/MedsBits";
import { Notice } from "../../../components/ui/Notice";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { useControlledMeds } from "../../../hooks/facility/medQueries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { mismatchCount } from "../../../lib/facility/mar";
import type { Facility } from "../../../types/facility";
import type { ControlledMed } from "../../../types/facilityMeds";

/** `/console/meds/controlled` (CH57): the controlled medications, book against stock, one medication's register (read only), and the witnessed as-needed dose. */
export function ControlledPage() {
  return <FacilityFrame>{(facility) => <Controlled key={facility.id} facility={facility} />}</FacilityFrame>;
}

function Controlled({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [unitId, setUnitId] = useState<string | null>(null);
  const [open, setOpen] = useState<ControlledMed | null>(null);
  const meds = useControlledMeds(orgId, facility.id, unitId);
  return (
    <>
      <ControlledPrnPanel facilityId={facility.id} unitId={unitId} />
      <section className="pc-card pc-panel" aria-label={t("facility.menu.controlled")}>
        <div className="pc-panel__bar">
          <div className="pc-filters">
            <UnitFilter
              id="controlled-unit"
              facilityId={facility.id}
              value={unitId}
              onChange={(value) => {
                setUnitId(value);
                setOpen(null);
              }}
            />
          </div>
          <RefreshButton isBusy={meds.isFetching} onRefresh={() => void meds.refetch()} />
        </div>
        <MedsNotice />
        {!meds.data ? (
          meds.error ? <LoadError error={meds.error} onRetry={() => void meds.refetch()} /> : <LoadingState />
        ) : meds.data.items.length === 0 ? (
          <EmptyState icon={BookLock} title={t("facility.meds.controlled.emptyTitle")} body={t(unitId ? "facility.meds.controlled.emptyUnit" : "facility.meds.controlled.emptyBody")} />
        ) : (
          <>
            {meds.data.isTruncated ? <Notice tone="info">{t("facility.meds.controlled.truncated")}</Notice> : null}
            {mismatchCount(meds.data.items) > 0 ? <Notice tone="warning">{t("facility.meds.controlled.mismatch", { count: mismatchCount(meds.data.items) })}</Notice> : null}
            <ControlledTable rows={meds.data.items} openId={open?.medicationId ?? null} onOpen={setOpen} />
          </>
        )}
      </section>
      {open ? <ControlledBook key={open.medicationId} med={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
