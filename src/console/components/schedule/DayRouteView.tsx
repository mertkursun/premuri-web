import { ArrowLeft, Route } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useStaff } from "../../hooks/orgQueries";
import { useDayMap, useVisitMapState } from "../../hooks/useDayMap";
import { useDayRoute } from "../../hooks/useDayRoute";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { addDays, localDay } from "../../lib/format";
import { canManageStaff } from "../../lib/staffModel";
import { goTo, useConsoleLocation } from "../../routes/location";
import { PATHS } from "../../routes/paths";
import { isMissingFunction } from "../../services/facility/call";
import { DAY_ROUTE_REACH } from "../../types/homeGaps2";
import { DayPick } from "../facility/DayPick";
import { RefreshButton } from "../facility/meds/MedsBits";
import { Button } from "../ui/Button";
import { FilterSelect } from "../ui/FilterSelect";
import { Notice } from "../ui/Notice";
import { EmptyState, LoadError, LoadingState } from "../ui/states";
import { Segment } from "../ui/Segment";
import { DayRouteList } from "./DayRouteList";
import { DayMapPanel } from "./map/DayMapPanel";

type RouteTab = "list" | "map";

/**
 * `/console/schedule?view=route` (CARE-HOME-API §12.10): the planned visits of a day per carer, in order. With the
 * organisation's map switch on, an owner or manager also gets the "Harita" tab (§13.1, `&tab=map`); the map is read
 * only while that tab is open, since every read is audited.
 */
export function DayRouteView() {
  const { t } = useTranslation("console");
  const { orgId, role, timeZone } = useOrgScope();
  const { query } = useConsoleLocation();
  const today = localDay(useNow(), timeZone);
  const [day, setDay] = useState(today);
  const [carerId, setCarerId] = useState<string | null>(null);
  const staff = useStaff(orgId);
  const route = useDayRoute(orgId, day, carerId);
  const mapState = useVisitMapState(orgId, canManageStaff(role));
  const hasMap = canManageStaff(role) && mapState.data?.canView === true;
  const [tab, setTab] = useState<RouteTab>(query.get("tab") === "map" ? "map" : "list");
  const isMapOpen = hasMap && tab === "map";
  /* The address asked for the map and this person does not get it: said so above the list, never left unexplained. */
  const isMapRefused = tab === "map" && !hasMap && (!canManageStaff(role) || mapState.data !== undefined);
  const map = useDayMap(orgId, day, carerId, isMapOpen);
  const shown = isMapOpen ? map : route;
  const carers = (staff.data ?? []).filter((member) => member.role === "caregiver" && member.status === "active");
  return (
    <section className="pc-card pc-panel" aria-label={t("dayRoute.title")}>
      <div className="pc-panel__bar">
        <div className="pc-filters">
          {hasMap ? <Segment label={t("dayMap.tabs")} value={isMapOpen ? "map" : "list"} options={[{ value: "list", label: t("dayMap.list") }, { value: "map", label: t("dayMap.map") }]} onChange={setTab} /> : null}
          <DayPick id="route-day" label={t("dayRoute.day")} value={day} min={addDays(today, -DAY_ROUTE_REACH)} max={addDays(today, DAY_ROUTE_REACH)} onChange={setDay} />
          <FilterSelect id="route-carer" label={t("schedule.carer")} value={carerId} allLabel={t("dayRoute.allCarers")} options={carers.map((member) => ({ value: member.userId, label: member.name ?? t("dayRoute.unknownCarer") }))} onChange={setCarerId} />
        </div>
        <div className="pc-actions">
          <RefreshButton isBusy={shown.isFetching} onRefresh={() => void shown.refetch()} />
          <Button size="sm" variant="outline" onClick={() => goTo(PATHS.schedule)}><ArrowLeft size={16} aria-hidden="true" />{t("dayRoute.back")}</Button>
        </div>
      </div>
      {isMapRefused ? <Notice tone="info" icon="lock">{t(canManageStaff(role) ? "dayMap.off" : "dayMap.managersOnly")}</Notice> : null}
      {isMapOpen ? (
        <DayMapPanel data={map.data} error={map.error} onRetry={() => void map.refetch()} />
      ) : !route.data ? (
        route.error ? (isMissingFunction(route.error) ? <Notice tone="info" icon="clock">{t("dayRoute.unavailable")}</Notice> : <LoadError error={route.error} onRetry={() => void route.refetch()} />) : <LoadingState />
      ) : route.data.caregivers.length === 0 ? (
        <EmptyState icon={Route} title={t("dayRoute.empty")} />
      ) : (
        <DayRouteList carers={route.data.caregivers} />
      )}
    </section>
  );
}
