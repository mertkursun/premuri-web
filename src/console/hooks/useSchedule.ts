import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { startOfDay, addDays } from "../lib/format";
import { livePatients, openGroupIds } from "../lib/patientsModel";
import { indexAssignments, WEEK_DAYS, type AssignmentIndex } from "../lib/schedule/week";
import { orThrow } from "../services/call";
import type { OrgError } from "../services/errors";
import { fetchShiftsBetween } from "../services/shifts";
import { fetchVisits } from "../services/visits";
import type { OrgPatient, OrgShift, OrgVisit, StaffMember } from "../types/org";
import { useConsents, usePatients, useStaff, useStaffLinks } from "./orgQueries";
import { keys } from "./queryKeys";
import { useOrgScope } from "./useOrgScope";

export interface ScheduleData {
  shifts: OrgShift[];
  visits: OrgVisit[];
  /** Groups that are neither archived nor handed back. */
  patients: OrgPatient[];
  /** Groups with a granted consent: the only ones that take shifts. */
  openGroups: ReadonlySet<string>;
  staff: StaffMember[];
  assignments: AssignmentIndex;
  patientName: (groupId: string) => string | null;
  /** By the patient record, for a shift whose group is gone. */
  recordName: (orgPatientId: string) => string | null;
}

export interface WeekSpan { fromIso: string; toIso: string }
export const weekSpan = (monday: string, timeZone: string): WeekSpan => ({ fromIso: startOfDay(monday, timeZone).toISOString(), toIso: startOfDay(addDays(monday, WEEK_DAYS), timeZone).toISOString() });

/** Everything the schedule of one week shows. No clinical read and no `view_group` audit row. */
export function useSchedule(monday: string): { data: ScheduleData | null; error: OrgError | null; refetch: () => void } {
  const { orgId, timeZone } = useOrgScope();
  const { fromIso, toIso } = weekSpan(monday, timeZone);
  const shifts = useQuery<OrgShift[], OrgError>({ queryKey: keys.schedule(orgId, fromIso), queryFn: () => orThrow(fetchShiftsBetween(orgId, fromIso, toIso)) });
  const visits = useQuery<OrgVisit[], OrgError>({ queryKey: keys.visits(orgId, fromIso, toIso), queryFn: () => orThrow(fetchVisits(orgId, fromIso, toIso)) });
  const patients = usePatients(orgId);
  const consents = useConsents(orgId);
  const staff = useStaff(orgId);
  const links = useStaffLinks(orgId);
  const reads = [shifts, visits, patients, consents, staff, links];

  const data = useMemo<ScheduleData | null>(() => {
    if (!shifts.data || !visits.data || !patients.data || !consents.data || !staff.data || !links.data) return null;
    const names = new Map(patients.data.map((patient) => [patient.groupId, patient.displayName]));
    const records = new Map(patients.data.map((patient) => [patient.id, patient.displayName]));
    return {
      shifts: shifts.data,
      visits: visits.data,
      patients: livePatients(patients.data),
      openGroups: openGroupIds(patients.data, consents.data),
      staff: staff.data,
      assignments: indexAssignments(links.data, staff.data),
      patientName: (groupId) => names.get(groupId) ?? null,
      recordName: (orgPatientId) => records.get(orgPatientId) ?? null,
    };
  }, [shifts.data, visits.data, patients.data, consents.data, staff.data, links.data]);

  return { data, error: data ? null : (reads.find((read) => read.error)?.error ?? null), refetch: () => reads.forEach((read) => void read.refetch()) };
}
