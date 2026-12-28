import { HeartHandshake } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CareDayTable } from "../../../components/facility/care/CareDayTable";
import { CareDetailDialog } from "../../../components/facility/care/CareDetailDialog";
import { DayPick } from "../../../components/facility/DayPick";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { RefreshButton, UnitFilter } from "../../../components/facility/meds/MedsBits";
import { FilterChip } from "../../../components/ui/FilterChip";
import { Notice } from "../../../components/ui/Notice";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { useCareDay } from "../../../hooks/facility/gaps2Queries";
import { useNow } from "../../../hooks/useNow";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { careAddress, withGaps } from "../../../lib/facility/careGap";
import { addDays, localDay } from "../../../lib/format";
import { isMissingFunction } from "../../../services/facility/call";
import type { Facility } from "../../../types/facility";
import { CARE_LIMITS } from "../../../types/facilityGaps2";
import { useConsoleLocation } from "../../location";
import "../../../styles/g2bCare.css";

/** `/console/care` (CARE-HOME-API §12.4): the daily care of the residents against their plans, and the plans. */
export function CarePage() {
  return <FacilityFrame>{(facility) => <CareOf key={facility.id} facility={facility} />}</FacilityFrame>;
}

function CareOf({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId, timeZone } = useOrgScope();
  const now = useNow();
  const { query: address } = useConsoleLocation();
  /* `?unit=…&day=…&gaps=1` is how a care gap alert opens the page (CARE-HOME-API §13.7); read once, when the page opens. */
  const [asked] = useState(() => careAddress(address, localDay(now, timeZone), CARE_LIMITS.dayReach));
  const [unitId, setUnitId] = useState<string | null>(asked.unitId);
  const [chosenDay, setChosenDay] = useState<string | null>(asked.day);
  const [isGapsOnly, setIsGapsOnly] = useState(asked.isGapsOnly);
  const [openId, setOpenId] = useState<string | null>(null);
  /* Today is asked without a day, so the facility's own today answers. */
  const care = useCareDay(orgId, facility.id, unitId, chosenDay);
  const today = care.data?.today ?? localDay(now, timeZone);
  const day = chosenDay ?? today;
  const opened = care.data?.residents.find((resident) => resident.orgPatientId === openId) ?? null;
  const rows = isGapsOnly ? withGaps(care.data?.residents ?? []) : (care.data?.residents ?? []);
  return (
    <section className="pc-card pc-panel" aria-label={t("facility.menu.care")}>
      <div className="pc-panel__bar">
        <div className="pc-filters">
          <DayPick id="care-day" label={t("facility.g2.day")} value={day} min={addDays(today, -CARE_LIMITS.dayReach)} max={today} onChange={(value) => setChosenDay(value === today ? null : value)} />
          <UnitFilter id="care-unit" facilityId={facility.id} value={unitId} onChange={setUnitId} />
          <FilterChip isOn={isGapsOnly} onChange={setIsGapsOnly}>{t("facility.g2bCare.gap.only")}</FilterChip>
        </div>
        <div className="pc-actions">
          <RefreshButton isBusy={care.isFetching} onRefresh={() => void care.refetch()} />
        </div>
      </div>
      {!care.data ? (
        care.error ? (isMissingFunction(care.error) ? <Notice tone="info" icon="clock">{t("facility.g2.unavailable")}</Notice> : <LoadError error={care.error} onRetry={() => void care.refetch()} />) : <LoadingState />
      ) : care.data.residents.length === 0 ? (
        <EmptyState icon={HeartHandshake} title={t("facility.dailyCare.empty")} />
      ) : rows.length === 0 ? (
        <EmptyState icon={HeartHandshake} title={t("facility.g2bCare.gap.empty")} />
      ) : (
        <CareDayTable rows={rows} isPastDay={day < today} onOpen={setOpenId} />
      )}
      {opened ? <CareDetailDialog key={opened.orgPatientId} resident={opened} onClose={() => setOpenId(null)} /> : null}
    </section>
  );
}
