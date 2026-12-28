import { Building2, CircleCheck, Siren } from "lucide-react";
import { useTranslation } from "react-i18next";
import { BriefingCard } from "../../../components/briefing/BriefingCard";
import { BoardStats } from "../../../components/facility/BoardStats";
import { DutyNowList } from "../../../components/facility/DutyNowList";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { OccupancyRing } from "../../../components/facility/OccupancyRing";
import { UnitCard } from "../../../components/facility/UnitCard";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { facilityHref } from "../../../hooks/facility/useFacility";
import { useOverview, useStructure } from "../../../hooks/facility/queries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { totalOf, unitRows } from "../../../lib/facility/bedMap";
import { canManageStaff } from "../../../lib/staffModel";
import type { Facility } from "../../../types/facility";
import { FACILITY_PATHS } from "../../facilityPaths";
import { PATHS } from "../../paths";
import { ConsoleLink } from "../../Redirect";

/** `/console/facility` (CH25): what is going on in the building now. Occupancy, the team on duty, open alerts by unit. */
export function BoardPage() {
  const { t } = useTranslation("console");
  const { role } = useOrgScope();
  return (
    <FacilityFrame
      actions={(facility) =>
        canManageStaff(role) ? (
          <>
            <ConsoleLink className="pc-btn pc-btn--ghost" to={`${FACILITY_PATHS.settings}?facility=${facility.id}`}>{t("facility.menu.settings")}</ConsoleLink>
            <ConsoleLink className="pc-btn pc-btn--primary" to={`${FACILITY_PATHS.admit}?facility=${facility.id}`}>{t("facility.residents.admit")}</ConsoleLink>
          </>
        ) : null
      }
    >
      {(facility, facilities) => (
        <>
          <BriefingCard facilityId={facility.id} />
          <Board facility={facility} facilities={facilities} />
        </>
      )}
    </FacilityFrame>
  );
}

function Board({ facility, facilities }: { facility: Facility; facilities: readonly Facility[] }) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const overview = useOverview(orgId, facility.id);
  const structure = useStructure(orgId, facility.id);
  if (!overview.data) return overview.error ? <LoadError error={overview.error} onRetry={() => void overview.refetch()} /> : <LoadingState />;
  const total = totalOf(overview.data);
  const units = unitRows(overview.data);
  if (units.length === 0) {
    const canEdit = canManageStaff(role);
    return (
      <EmptyState
        icon={Building2}
        title={t("facility.board.emptyTitle")}
        body={t(canEdit ? "facility.board.emptyBody" : "facility.board.emptyBodyReader")}
        action={canEdit ? <ConsoleLink className="pc-btn pc-btn--primary" to={facilityHref(FACILITY_PATHS.structure, facility, facilities)}>{t("facility.beds.editStructure")}</ConsoleLink> : undefined}
      />
    );
  }
  const alerts = total?.openAlerts ?? 0;
  return (
    <div className="pc-board">
      <div className="pc-board__summary">
        <section className="pc-card pc-board__total" aria-label={t("facility.board.occupancyTitle")}>
          <h2 className="pc-subtitle">{facility.name}</h2>
          {total ? <OccupancyRing row={total} /> : null}
          <p className="pc-caption pc-num">{t("facility.board.licensed", { count: facility.capacity })}</p>
        </section>
        {total ? <BoardStats total={total} unitCount={units.length} hrefOf={(path) => facilityHref(path, facility, facilities)} /> : null}
      </div>
      <div className="pc-stack pc-board__units">
        {units.map((row) => (
          <UnitCard key={row.unitId} row={row} href={facilityHref(FACILITY_PATHS.beds, facility, facilities, { unit: row.unitId })} />
        ))}
      </div>
      <div className="pc-stack pc-board__bottom">
        <DutyNowList units={structure.data?.units ?? []} />
        <section className="pc-card pc-dutynow" aria-labelledby="pc-board-alerts">
          <h2 id="pc-board-alerts" className="pc-subtitle">{t("facility.board.alertsTitle")}</h2>
          <div className="pc-softrow" data-tone={alerts > 0 ? "warning" : "success"}>
            <span className="pc-softrow__icon" aria-hidden="true">{alerts > 0 ? <Siren size={18} /> : <CircleCheck size={18} />}</span>
            <p className={alerts > 0 ? "pc-cell-warning pc-num" : "pc-caption"}>{alerts > 0 ? t("facility.board.openAlerts", { count: alerts }) : t("facility.board.noAlerts")}</p>
          </div>
          <ConsoleLink className="pc-link" to={PATHS.alerts}>{t("facility.board.toAlerts")}</ConsoleLink>
        </section>
      </div>
    </div>
  );
}
