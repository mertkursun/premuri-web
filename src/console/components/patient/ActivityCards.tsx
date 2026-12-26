import { useTranslation } from "react-i18next";
import { visitMs } from "../../lib/detailModel";
import type { Formatter } from "../../lib/format";
import { alertChipKey, kindOfAlert } from "../../lib/overviewModel";
import { PATHS, withQuery } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import type { GroupAlert, GroupShift, GroupVisit } from "../../types/org";
import { PriorityChip } from "../ui/PriorityChip";
import { Tag, type TagTone } from "../ui/Tag";

/** Open alerts of the group; rendered only when there are any. */
export function GroupAlerts({ alerts, format, now }: { alerts: readonly GroupAlert[]; format: Formatter; now: Date }) {
  const { t } = useTranslation("console");
  if (alerts.length === 0) return null;
  return (
    <section className="pc-card pc-block pc-col-12" aria-labelledby="group-alerts-title">
      <h2 className="pc-subtitle" id="group-alerts-title">{t("detail.alerts")}</h2>
      <ul className="pc-lines">
        {alerts.map((alert) => (
          <li key={alert.id}>
            <PriorityChip kind={kindOfAlert(alert.kind)} label={t(alertChipKey(alert.kind))} />
            <span className="pc-num">{format.dayTime(alert.occurredAt, now)}</span>
            <span className="pc-lines__grow">{alert.acknowledgedAt ? t("detail.alertHandled", { time: format.time(alert.acknowledgedAt) }) : t("detail.alertOpen")}</span>
            <ConsoleLink className="pc-link" to={withQuery(PATHS.alerts, { id: alert.id })}>{t("detail.openAlert")}</ConsoleLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

const VISIT_TONE: Record<GroupVisit["status"], TagTone> = { open: "success", completed: "neutral", auto_closed: "warning", voided: "neutral" };

/** Visits of the last 14 days. Distance to the registered address only, never a coordinate. */
export function VisitList({ visits, format, now }: { visits: readonly GroupVisit[]; format: Formatter; now: Date }) {
  const { t } = useTranslation("console");
  return (
    <section className="pc-card pc-block pc-col-8" aria-labelledby="visits-title">
      <h2 className="pc-subtitle" id="visits-title">{t("detail.visits")}</h2>
      {visits.length === 0 ? <p className="pc-caption">{t("detail.noVisits")}</p> : null}
      <ul className="pc-lines">
        {visits.map((visit) => (
          <li key={visit.id}>
            <strong>{visit.caregiverName}</strong>
            <span className="pc-num pc-lines__grow">
              {visit.checkOutAt ? t("visit.range", { from: format.dayTime(visit.checkInAt, now), to: format.time(visit.checkOutAt) }) : t("visit.since", { from: format.dayTime(visit.checkInAt, now) })}
            </span>
            <span className="pc-num">{format.duration(visitMs(visit, now))}</span>
            <span className="pc-num">{visit.checkInDistanceM === null ? t("visit.noDistance") : t("visit.distance", { count: Math.round(visit.checkInDistanceM) })}</span>
            <Tag tone={VISIT_TONE[visit.status]}>{t(`visit.status.${visit.status}`)}</Tag>
            {visit.isCorrected ? <Tag>{t("visit.corrected")}</Tag> : null}
            {visit.isOffline ? <Tag>{t("visit.offline")}</Tag> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Shifts from yesterday to a week ahead. */
export function ShiftList({ shifts, format, now, nameOf }: { shifts: readonly GroupShift[]; format: Formatter; now: Date; nameOf: (userId: string) => string }) {
  const { t } = useTranslation("console");
  const planned = shifts.filter((shift) => shift.status === "scheduled");
  return (
    <section className="pc-card pc-block pc-col-12" aria-labelledby="shifts-title">
      <h2 className="pc-subtitle" id="shifts-title">{t("detail.shifts")}</h2>
      {planned.length === 0 ? <p className="pc-caption">{t("detail.noShifts")}</p> : null}
      <ul className="pc-lines">
        {planned.map((shift) => (
          <li key={shift.id}>
            <strong>{shift.caregiverUserId === null ? t("schedule.goneCarer") : nameOf(shift.caregiverUserId)}</strong>
            <span className="pc-num pc-lines__grow">{t("visit.range", { from: format.dayTime(shift.startsAt, now), to: format.time(shift.endsAt) })}</span>
            <span className="pc-num">{format.duration(Date.parse(shift.endsAt) - Date.parse(shift.startsAt))}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
