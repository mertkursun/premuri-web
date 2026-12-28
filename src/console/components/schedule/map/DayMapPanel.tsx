import { MapPin as MapPinIcon } from "lucide-react";
import { lazy, Suspense, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import type { OrgError } from "../../../services/errors";
import { isMissingFunction } from "../../../services/facility/call";
import type { DayMap } from "../../../types/dayMap";
import { Notice } from "../../ui/Notice";
import { EmptyState, LoadError, LoadingState } from "../../ui/states";
import { MAP_PERSON_TOKENS, MAP_TILES, mapAttributionHtml } from "./constants";
import { DayMapLegend, type LegendEntry } from "./DayMapLegend";
import type { MapPin } from "./LeafletMap";
import "../../../styles/dayMap.css";

const LeafletMap = lazy(() => import("./LeafletMap"));

interface DayMapPanelProps { data: DayMap | "off" | undefined; error: OrgError | null; onRetry: () => void }

/** The map tab of the day route: rounded positions of the day's planned visits, coloured by carer. Screen only. */
export function DayMapPanel({ data, error, onRetry }: DayMapPanelProps) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const drawn = useMemo(() => {
    if (!data || data === "off") return { pins: [] as MapPin[], legend: [] as LegendEntry[] };
    const order = [...new Set(data.stops.map((stop) => stop.caregiverUserId ?? ""))];
    const tokenOf = (id: string | null) => MAP_PERSON_TOKENS[order.indexOf(id ?? "") % MAP_PERSON_TOKENS.length] ?? MAP_PERSON_TOKENS[0];
    const pins = data.stops.map((stop) => ({
      id: stop.shiftId, lat: stop.lat, lng: stop.lng, label: String(stop.seq), colorToken: tokenOf(stop.caregiverUserId),
      text: `${stop.patientName} · ${format.time(stop.startsAt)}–${format.time(stop.endsAt)} · ${stop.caregiverName ?? t("dayRoute.unknownCarer")}`,
    }));
    const legend = order.map((id) => {
      const own = data.stops.filter((stop) => (stop.caregiverUserId ?? "") === id);
      return { key: id || "none", name: own[0]?.caregiverName ?? null, colorToken: tokenOf(id || null), count: own.length };
    });
    return { pins, legend };
  }, [data, format, t]);
  if (!data) return error ? (isMissingFunction(error) ? <Notice tone="info" icon="clock">{t("dayMap.unavailable")}</Notice> : <LoadError error={error} onRetry={onRetry} />) : <LoadingState />;
  if (data === "off") return <Notice tone="info" icon="clock">{t("dayMap.off")}</Notice>;
  return (
    <div className="pc-map">
      {data.isLimited ? <Notice tone="warning">{t("dayMap.limited")}</Notice> : null}
      {data.isTruncated ? <Notice tone="warning">{t("dayMap.truncated")}</Notice> : null}
      {data.stops.length === 0 ? (
        <EmptyState icon={MapPinIcon} title={t(data.isLimited ? "dayMap.emptyLimited" : "dayMap.empty")} />
      ) : (
        <>
          <DayMapLegend entries={drawn.legend} />
          <Suspense fallback={<LoadingState />}>
            <LeafletMap pins={drawn.pins} attribution={mapAttributionHtml(MAP_TILES, t("dayMap.attribution"))} ariaLabel={t("dayMap.title")} />
          </Suspense>
        </>
      )}
      <p className="pc-caption pc-num">
        {[data.precisionM ? t("dayMap.precision", { count: data.precisionM }) : null, data.withoutGeo > 0 ? t("dayMap.withoutGeo", { count: data.withoutGeo }) : null, t("dayMap.audited")].filter(Boolean).join(" · ")}
      </p>
    </div>
  );
}
