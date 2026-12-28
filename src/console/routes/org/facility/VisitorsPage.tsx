import { DoorOpen, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { DayPick } from "../../../components/facility/DayPick";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { RefreshButton, UnitFilter } from "../../../components/facility/meds/MedsBits";
import { VisitorDialog } from "../../../components/facility/visitors/VisitorDialog";
import { VisitorTable } from "../../../components/facility/visitors/VisitorTable";
import { Button } from "../../../components/ui/Button";
import { FilterChip } from "../../../components/ui/FilterChip";
import { Notice } from "../../../components/ui/Notice";
import { EmptyState, LoadError, LoadingState, OrgErrorNotice } from "../../../components/ui/states";
import { useVisitors } from "../../../hooks/facility/gaps2Queries";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useResidents } from "../../../hooks/facility/queries";
import { useNow } from "../../../hooks/useNow";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { addDays, localDay } from "../../../lib/format";
import { isMissingFunction } from "../../../services/facility/call";
import { checkOutVisitor } from "../../../services/facility/visitors";
import type { Facility } from "../../../types/facility";
import { VISITOR_DAY_REACH, type VisitorEntry } from "../../../types/facilityGaps2";

/** `/console/visitors` (CARE-HOME-API §12.2): who came to whom on a day, who is still inside, entry and exit. */
export function VisitorsPage() {
  return <FacilityFrame>{(facility) => <VisitorsOf key={facility.id} facility={facility} />}</FacilityFrame>;
}

function VisitorsOf({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId, timeZone } = useOrgScope();
  const now = useNow();
  const [chosenDay, setChosenDay] = useState<string | null>(null);
  const [unitId, setUnitId] = useState<string | null>(null);
  const [isOpenOnly, setIsOpenOnly] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const residents = useResidents(orgId, facility.id);
  /* "Inside" is asked without a day: an open visit of yesterday is still inside. */
  const visitors = useVisitors(orgId, facility.id, { day: isOpenOnly ? null : chosenDay, unitId, isOpenOnly });
  const { run, error, reset } = useOrgAction();
  const today = visitors.data?.today ?? localDay(now, timeZone);
  const checkOut = async (entry: VisitorEntry) => {
    setBusyId(entry.id);
    await run(() => checkOutVisitor(entry.id), [facilityKeys.visitorsOf(orgId)]);
    setBusyId(null);
  };
  const present = (residents.data ?? []).filter((resident) => resident.status === "admitted");
  return (
    <section className="pc-card pc-panel" aria-label={t("facility.menu.visitors")}>
      <div className="pc-panel__bar">
        <div className="pc-filters">
          <DayPick id="visitors-day" label={t("facility.g2.day")} value={chosenDay ?? today} min={addDays(today, -VISITOR_DAY_REACH)} max={today} isDisabled={isOpenOnly} onChange={(day) => { setChosenDay(day === today ? null : day); reset(); }} />
          <UnitFilter id="visitors-unit" facilityId={facility.id} value={unitId} onChange={setUnitId} />
          <FilterChip isOn={isOpenOnly} onChange={setIsOpenOnly}>{t("facility.visitors.openOnly")}</FilterChip>
        </div>
        <div className="pc-actions">
          <RefreshButton isBusy={visitors.isFetching} onRefresh={() => void visitors.refetch()} />
          <Button size="sm" onClick={() => setIsAdding(true)}><Plus size={16} aria-hidden="true" />{t("facility.visitors.add")}</Button>
        </div>
      </div>
      {error ? <OrgErrorNotice error={error} /> : null}
      {visitors.data?.isTruncated ? <Notice tone="warning">{t("facility.g2.truncated")}</Notice> : null}
      {!visitors.data ? (
        visitors.error ? (isMissingFunction(visitors.error) ? <Notice tone="info" icon="clock">{t("facility.g2.unavailable")}</Notice> : <LoadError error={visitors.error} onRetry={() => void visitors.refetch()} />) : <LoadingState />
      ) : visitors.data.items.length === 0 ? (
        <EmptyState icon={DoorOpen} title={t(isOpenOnly ? "facility.visitors.emptyOpen" : "facility.visitors.empty")} />
      ) : (
        <VisitorTable rows={visitors.data.items} hasDates={isOpenOnly} busyId={busyId} onCheckOut={(entry) => void checkOut(entry)} />
      )}
      {isAdding ? <VisitorDialog residents={present} onClose={() => setIsAdding(false)} /> : null}
    </section>
  );
}
