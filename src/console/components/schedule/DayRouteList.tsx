import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import type { RouteCarer, RouteLeg } from "../../types/homeGaps2";
import { Tag } from "../ui/Tag";

/** A carer's stops of the day in order, with the distance band and the free time between two stops. No map, no address. */
export function DayRouteList({ carers }: { carers: readonly RouteCarer[] }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const legText = (leg: RouteLeg) => [leg.kmBand ? t(`dayRoute.band.${leg.kmBand}`) : t("dayRoute.noDistance"), leg.gapMinutes !== null ? t("dayRoute.gap", { count: leg.gapMinutes }) : null, leg.isTight ? t("dayRoute.tight") : null].filter(Boolean).join(" · ");
  return (
    <div className="pc-route">
      {carers.map((carer) => (
        <section key={carer.userId} className="pc-route__carer" aria-label={carer.name ?? t("dayRoute.unknownCarer")}>
          <h3>{carer.name ?? t("dayRoute.unknownCarer")} <span className="pc-cell-sub">{t("dayRoute.stops", { count: carer.stops.length })}</span></h3>
          <ol className="pc-route__stops">
            {carer.stops.map((stop) => (
              <li key={stop.shiftId}>
                {stop.leg ? <p className="pc-route__leg" data-tight={stop.leg.isTight || undefined}>{legText(stop.leg)}</p> : null}
                <div className="pc-route__stop">
                  <strong>{stop.patientName}</strong>
                  <span className="pc-caption pc-num">{[`${format.time(stop.startsAt)}–${format.time(stop.endsAt)}`, stop.areaLabel].filter(Boolean).join(" · ")}</span>
                  {stop.hasGeo ? null : <span><Tag>{t("dayRoute.noGeo")}</Tag></span>}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
