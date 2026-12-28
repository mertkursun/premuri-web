import { ArrowLeft, Printer, TableProperties } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { DayPick } from "../../../components/facility/DayPick";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { UnitMarPrint } from "../../../components/facility/mar/UnitMarPrint";
import { Button } from "../../../components/ui/Button";
import { Notice } from "../../../components/ui/Notice";
import { EmptyState, LoadError, LoadingState, OrgErrorNotice } from "../../../components/ui/states";
import { useUnitMar } from "../../../hooks/facility/gaps2Queries";
import { useNow } from "../../../hooks/useNow";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { addDays, localDay } from "../../../lib/format";
import { printReport } from "../../../lib/print";
import { isMissingFunction } from "../../../services/facility/call";
import { fetchUnitMar } from "../../../services/facility/unitMar";
import type { Facility } from "../../../types/facility";
import { UNIT_MAR_DAY_REACH } from "../../../types/facilityGaps2";
import { FACILITY_PATHS } from "../../facilityPaths";
import { goTo, useConsoleLocation } from "../../location";
import { withQuery } from "../../paths";

const isDay = (value: string | null): value is string => value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value);

/** `/console/meds/print?unit=<id>&day=<day>` (CARE-HOME-API §12.6): a unit's chart of one day, made to be printed. */
export function UnitMarPrintPage() {
  return <FacilityFrame>{(facility) => <PrintOf key={facility.id} facility={facility} />}</FacilityFrame>;
}

function PrintOf({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { timeZone } = useOrgScope();
  const { query } = useConsoleLocation();
  const today = localDay(useNow(), timeZone);
  const unitId = query.get("unit");
  const asked = query.get("day");
  const day = isDay(asked) ? asked : today;
  const back = <Button size="sm" variant="ghost" onClick={() => goTo(FACILITY_PATHS.meds)}><ArrowLeft size={16} aria-hidden="true" />{t("facility.unitMar.back")}</Button>;
  if (!unitId) return <EmptyState icon={TableProperties} title={t("facility.unitMar.noUnit")} action={back} />;
  return <Chart key={`${unitId}-${day}`} facility={facility} unitId={unitId} day={day} today={today} back={back} />;
}

function Chart({ facility, unitId, day, today, back }: { facility: Facility; unitId: string; day: string; today: string; back: ReactNode }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const paper = useRef<HTMLElement>(null);
  const mar = useUnitMar(orgId, facility.id, unitId, day);
  const { run, isPending, error } = useOrgAction();
  /* Printing is an export of its own: the server writes its audit row before the paper is made. */
  const print = async () => {
    if (isPending) return;
    const result = await run(() => fetchUnitMar(facility.id, unitId, day, "pdf"));
    if (result.ok) printReport(paper.current);
  };
  return (
    <div className="pc-stack">
      <section className="pc-card pc-panel pc-noprint" aria-label={t("facility.menu.medsPrint")}>
        <div className="pc-panel__bar">
          <div className="pc-filters">
            {back}
            <DayPick id="unit-mar-day" label={t("facility.g2.day")} value={day} min={addDays(today, -UNIT_MAR_DAY_REACH)} max={today} onChange={(value) => goTo(withQuery(FACILITY_PATHS.medsPrint, { unit: unitId, day: value }), { replace: true })} />
          </div>
          <Button size="sm" disabled={!mar.data} isLoading={isPending} onClick={() => void print()}><Printer size={16} aria-hidden="true" />{t("facility.g2.print")}</Button>
        </div>
        {error ? <OrgErrorNotice error={error} /> : null}
      </section>
      {!mar.data ? (
        mar.error ? (isMissingFunction(mar.error) ? <Notice tone="info" icon="clock">{t("facility.g2.unavailable")}</Notice> : <LoadError error={mar.error} onRetry={() => void mar.refetch()} />) : <LoadingState />
      ) : (
        <UnitMarPrint mar={mar.data} paper={paper} />
      )}
    </div>
  );
}
