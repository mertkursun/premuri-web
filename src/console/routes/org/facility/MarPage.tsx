import { Printer, TableProperties } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { MarGrid, type SlotPick } from "../../../components/facility/meds/MarGrid";
import { MarLists } from "../../../components/facility/meds/MarLists";
import { MarLegend } from "../../../components/facility/meds/MarMarks";
import { MarRangeBar } from "../../../components/facility/meds/MarRangeBar";
import { MarSlotDetail } from "../../../components/facility/meds/MarSlotDetail";
import { MarTotals } from "../../../components/facility/meds/MarTotals";
import { MarExportButton } from "../../../components/facility/meds/MedExport";
import { MedsNotice, RefreshButton, UnitFilter } from "../../../components/facility/meds/MedsBits";
import { ResidentFilter } from "../../../components/facility/meds/ResidentFilter";
import { RoundStatusPanel } from "../../../components/facility/meds/RoundStatusPanel";
import { Button } from "../../../components/ui/Button";
import { Segment } from "../../../components/ui/Segment";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { useMar } from "../../../hooks/facility/medQueries";
import { useNow } from "../../../hooks/useNow";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { daysOf, MAR_DEFAULT_SPAN, spanRange, type MarRange } from "../../../lib/facility/mar";
import { placeLabel } from "../../../lib/facility/orderForm";
import { localDay } from "../../../lib/format";
import type { Facility } from "../../../types/facility";
import type { Mar } from "../../../types/facilityMeds";
import { FACILITY_PATHS } from "../../facilityPaths";
import { goTo } from "../../location";
import { withQuery } from "../../paths";

const MED_TABS = ["status", "record"] as const;
type MedTab = (typeof MED_TABS)[number];

/**
 * `/console/meds` (CH56, DESIGN-CARE-HOME §6.3): how the rounds of the day stand, and one resident's medication
 * administration chart (days × times, with what the grid cannot hold). Only the open tab asks the server.
 */
export function MarPage() {
  return <FacilityFrame>{(facility) => <MedTabs key={facility.id} facility={facility} />}</FacilityFrame>;
}

function MedTabs({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const [tab, setTab] = useState<MedTab>("status");
  return (
    <>
      <div className="pc-meds__tabs pc-noprint">
        <Segment label={t("facility.meds.tabs.label")} value={tab} options={MED_TABS.map((value) => ({ value, label: t(`facility.meds.tabs.${value}`) }))} onChange={setTab} />
      </div>
      {tab === "status" ? <RoundStatusPanel facility={facility} /> : <Chart facility={facility} />}
    </>
  );
}

function Chart({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId, timeZone } = useOrgScope();
  const today = localDay(useNow(), timeZone);
  const [unitId, setUnitId] = useState<string | null>(null);
  const [orgPatientId, setOrgPatientId] = useState<string | null>(null);
  const [range, setRange] = useState<MarRange>(() => spanRange(today, MAR_DEFAULT_SPAN));
  const mar = useMar(orgId, orgPatientId, range.from, range.to, true);
  return (
    <section className="pc-card pc-panel pc-mar" aria-label={t("facility.menu.meds")}>
      <div className="pc-panel__bar pc-noprint">
        <div className="pc-filters">
          <UnitFilter id="mar-unit" facilityId={facility.id} value={unitId} onChange={setUnitId} />
          <ResidentFilter id="mar-resident" facilityId={facility.id} unitId={unitId} value={orgPatientId} allLabel={t("facility.meds.mar.chooseResident")} onChange={setOrgPatientId} />
        </div>
        <div className="pc-actions">
          {orgPatientId ? <RefreshButton isBusy={mar.isFetching} onRefresh={() => void mar.refetch()} /> : null}
          <MarExportButton mar={mar.data} />
          {unitId ? <Button variant="outline" size="sm" onClick={() => goTo(withQuery(FACILITY_PATHS.medsPrint, { unit: unitId, day: today }))}><Printer size={16} aria-hidden="true" />{t("facility.unitMar.open")}</Button> : null}
          <Button variant="outline" size="sm" disabled={!mar.data} onClick={() => window.print()}><Printer size={16} aria-hidden="true" />{t("facility.meds.mar.print")}</Button>
        </div>
      </div>
      <MarRangeBar today={today} range={range} onChange={setRange} />
      <MedsNotice />
      {orgPatientId === null ? (
        <EmptyState icon={TableProperties} title={t("facility.meds.mar.chooseTitle")} body={t("facility.meds.mar.chooseBody")} />
      ) : mar.error ? (
        <LoadError error={mar.error} onRetry={() => void mar.refetch()} />
      ) : !mar.data ? (
        <LoadingState />
      ) : (
        <ChartBody key={`${mar.data.orgPatientId}-${mar.data.from}-${mar.data.to}`} mar={mar.data} />
      )}
    </section>
  );
}

function ChartBody({ mar }: { mar: Mar }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const [picked, setPicked] = useState<SlotPick | null>(null);
  const medication = picked ? (mar.medications.find((item) => item.medicationId === picked.medicationId) ?? null) : null;
  const slot = picked && medication ? (medication.days.find((day) => day.day === picked.day)?.slots.find((item) => item.doseTime === picked.doseTime) ?? null) : null;
  const charted = mar.medications.filter((item) => item.days.length > 0);
  return (
    <div className="pc-mar__body">
      <header className="pc-mar__head">
        <h2 className="pc-meds__title">{mar.displayName}{mar.birthYear ? <span className="pc-num pc-cell-muted"> · {mar.birthYear}</span> : null}</h2>
        <p className="pc-caption pc-num">{[placeLabel(mar) ?? t("facility.meds.noBed"), `${format.day(mar.from)} – ${format.day(mar.to)}`, t("facility.meds.mar.grace", { count: mar.roundGraceMin })].join(" · ")}</p>
      </header>
      {mar.medications.length === 0 ? (
        <EmptyState icon={TableProperties} title={t("facility.meds.mar.emptyTitle")} body={t("facility.meds.mar.emptyBody")} />
      ) : (
        <>
          {charted.length > 0 ? (
            <>
              <MarGrid medications={charted} days={daysOf(mar)} today={mar.today} picked={picked} onPick={setPicked} />
              <MarSlotDetail medication={medication} day={picked?.day ?? null} slot={slot} />
              <MarLegend />
            </>
          ) : (
            <p className="pc-caption pc-meds__notice">{t("facility.meds.mar.noSlots")}</p>
          )}
          <MarLists mar={mar} />
          <MarTotals totals={mar.totals} />
        </>
      )}
    </div>
  );
}
