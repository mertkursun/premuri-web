import { useTranslation } from "react-i18next";
import { useLastVisits, usePatients, useWeekShifts } from "../../hooks/orgQueries";
import { useOrgScope } from "../../hooks/useOrgScope";
import type { StaffMember, StaffShift } from "../../types/org";
import { LoadError, SkeletonRows } from "../ui/states";

/** This week's shifts and the last five visits of one member. */
export function StaffActivity({ member, now }: { member: StaffMember; now: Date }) {
  const { t } = useTranslation("console");
  const { orgId, timeZone, format } = useOrgScope();
  const shifts = useWeekShifts(orgId, timeZone);
  const visits = useLastVisits(orgId, member.userId);
  const patients = usePatients(orgId);
  const own = shifts.data?.filter((shift) => shift.caregiverUserId === member.userId);
  /* The record outlives the group: a shift of a group that left still names its patient. */
  const patientOf = (shift: StaffShift) => patients.data?.find((patient) => (shift.groupId === null ? patient.id === shift.orgPatientId : patient.groupId === shift.groupId))?.displayName ?? t("staffDetail.group");
  return (
    <>
      <section className="pc-card pc-block pc-col-6" aria-labelledby="week-title">
        <h2 className="pc-subtitle" id="week-title">{t("staffDetail.week")}</h2>
        {!own ? shifts.error ? <LoadError error={shifts.error} onRetry={() => void shifts.refetch()} /> : <SkeletonRows rows={3} /> : null}
        {own?.length === 0 ? <p className="pc-caption">{t("staffDetail.noShifts")}</p> : null}
        <ul className="pc-lines">
          {own?.map((shift) => (
            <li key={shift.id}>
              <strong>{patientOf(shift)}</strong>
              <span className="pc-num pc-lines__grow">{t("visit.range", { from: format.dayTime(shift.startsAt, now), to: format.time(shift.endsAt) })}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="pc-card pc-block pc-col-6" aria-labelledby="last-visits-title">
        <h2 className="pc-subtitle" id="last-visits-title">{t("staffDetail.visits")}</h2>
        {!visits.data ? visits.error ? <LoadError error={visits.error} onRetry={() => void visits.refetch()} /> : <SkeletonRows rows={3} /> : null}
        {visits.data?.length === 0 ? <p className="pc-caption">{t("staffDetail.noVisits")}</p> : null}
        <ul className="pc-lines">
          {visits.data?.map((visit) => (
            <li key={visit.id}>
              <strong>{visit.patientName ?? t("staffDetail.group")}</strong>
              <span className="pc-num pc-lines__grow">
                {visit.checkOutAt ? t("visit.range", { from: format.dayTime(visit.checkInAt, now), to: format.time(visit.checkOutAt) }) : t("visit.since", { from: format.dayTime(visit.checkInAt, now) })}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
