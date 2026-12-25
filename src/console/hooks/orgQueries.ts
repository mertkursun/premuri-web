import { useQuery } from "@tanstack/react-query";
import { localDay, startOfDay, weekRange } from "../lib/format";
import { canManageStaff } from "../lib/staffModel";
import { fetchResolvedAlerts } from "../services/alerts";
import { fetchAssignmentHistory, type AssignmentScope } from "../services/audit";
import { fetchAssignCandidates, previewTeam } from "../services/bulkAssign";
import { orThrow, orThrowPaged, type Paged } from "../services/call";
import { fetchFamilySeats } from "../services/familySeats";
import type { OrgError } from "../services/errors";
import { fetchGroupDetail } from "../services/groupDetail";
import { fetchConsents, fetchGroupConsents, fetchPatientByGroup, fetchPatients, fetchStaffLinks } from "../services/patients";
import { fetchMyDeliveries, fetchMyNotifyPrefs, fetchNotifyRules } from "../services/notifications";
import { fetchStaffLoad } from "../services/staffLoad";
import { fetchPatientAreas, fetchTeams } from "../services/teams";
import type { StaffLoad } from "../types/load";
import type { Deliveries, NotifyPrefs, NotifyRule } from "../types/notify";
import { fetchLastVisits, fetchPendingInvites, fetchScheduledShifts, fetchSeatUsage, fetchStaff } from "../services/staff";
import type { AssignCandidates, AuditEntry, BulkAssignResult, OrgTeam, PatientArea, GroupConsent, GroupDetail, OrgAlert, OrgPatient, PendingInvite, SeatUsage, FamilySeat, StaffLink, StaffMember, StaffShift, StaffVisit } from "../types/org";
import { keys } from "./queryKeys";
import { useNow } from "./useNow";
import { useOrgScope } from "./useOrgScope";

/** The organization's plain reads. Errors arrive as `OrgError`, ready for a message. */
export const useResolvedToday = (orgId: string, timeZone: string, isEnabled: boolean) => {
  const day = localDay(useNow(), timeZone);
  return useQuery<OrgAlert[], OrgError>({
    queryKey: keys.resolvedAlerts(orgId, day),
    queryFn: () => orThrow(fetchResolvedAlerts(orgId, startOfDay(day, timeZone).toISOString())),
    enabled: isEnabled,
  });
};
const rowsOf = <T,>(page: Paged<T>): T[] => page.rows;
const isTruncatedOf = (page: Paged<unknown>): boolean => page.isTruncated;
const patientsRead = (orgId: string) => ({ queryKey: keys.patients(orgId), queryFn: () => orThrowPaged(fetchPatients(orgId)) });
const consentsRead = (orgId: string) => ({ queryKey: keys.consents(orgId), queryFn: () => orThrowPaged(fetchConsents(orgId)) });
export const usePatients = (orgId: string) => useQuery<Paged<OrgPatient>, OrgError, OrgPatient[]>({ ...patientsRead(orgId), select: rowsOf });
export const usePatient = (orgId: string, groupId: string) =>
  useQuery<{ patient: OrgPatient | null }, OrgError>({ queryKey: keys.patient(orgId, groupId), queryFn: () => orThrow(fetchPatientByGroup(orgId, groupId)) });
export const useConsents = (orgId: string) => useQuery<Paged<GroupConsent>, OrgError, GroupConsent[]>({ ...consentsRead(orgId), select: rowsOf });
/** True when the register or the consent list stopped at the read ceiling: the same two reads, no request of its own. */
export function useIsRegisterTruncated(orgId: string): boolean {
  const patients = useQuery<Paged<OrgPatient>, OrgError, boolean>({ ...patientsRead(orgId), select: isTruncatedOf });
  const consents = useQuery<Paged<GroupConsent>, OrgError, boolean>({ ...consentsRead(orgId), select: isTruncatedOf });
  return patients.data === true || consents.data === true;
}
export const useGroupConsents = (orgId: string, groupId: string) =>
  useQuery<GroupConsent[], OrgError>({ queryKey: keys.groupConsents(orgId, groupId), queryFn: () => orThrow(fetchGroupConsents(orgId, groupId)) });

/** Each read is one audit row, so nothing repeats it on its own: no interval, no retry, no refetch when a panel reopens. */
export const useGroupDetail = (orgId: string, groupId: string | null) =>
  useQuery<GroupDetail, OrgError>({
    queryKey: keys.groupDetail(orgId, groupId ?? ""),
    queryFn: () => orThrow(fetchGroupDetail(groupId ?? "")),
    enabled: groupId !== null,
    retry: false,
  });

/** Names and addresses come with the directory for owners and managers, so the answer is kept per right. */
export const useStaff = (orgId: string) => {
  const canReadDirectory = canManageStaff(useOrgScope().role);
  return useQuery<StaffMember[], OrgError>({ queryKey: [...keys.staff(orgId), canReadDirectory], queryFn: () => orThrow(fetchStaff(orgId, canReadDirectory)) });
};
export const useStaffLinks = (orgId: string) => useQuery<StaffLink[], OrgError>({ queryKey: keys.staffLinks(orgId), queryFn: () => orThrow(fetchStaffLinks(orgId)) });
export const useFamilySeats = (orgId: string) => useQuery<FamilySeat[], OrgError>({ queryKey: keys.familySeats(orgId), queryFn: () => orThrow(fetchFamilySeats(orgId)) });
export const useSeatUsage = (orgId: string) => useQuery<SeatUsage, OrgError>({ queryKey: keys.seats(orgId), queryFn: () => orThrow(fetchSeatUsage(orgId)) });
export const useInvites = (orgId: string) => useQuery<PendingInvite[], OrgError>({ queryKey: keys.invites(orgId), queryFn: () => orThrow(fetchPendingInvites(orgId)) });
export const useWeekShifts = (orgId: string, timeZone: string) => {
  const { from, to } = weekRange(useNow(), timeZone);
  return useQuery<StaffShift[], OrgError>({ queryKey: keys.shifts(orgId, from.toISOString()), queryFn: () => orThrow(fetchScheduledShifts(orgId, from.toISOString(), to.toISOString())) });
};
export const useLastVisits = (orgId: string, userId: string) =>
  useQuery<StaffVisit[], OrgError>({ queryKey: keys.lastVisits(orgId, userId), queryFn: () => orThrow(fetchLastVisits(orgId, userId)) });

/** Teams and areas feed filters on screens that work without them: no retry, and a failed read simply shows no filter. */
export const useTeams = (orgId: string) => useQuery<OrgTeam[], OrgError>({ queryKey: keys.teams(orgId), queryFn: () => orThrow(fetchTeams(orgId)), retry: false });
export const usePatientAreas = (orgId: string) => useQuery<PatientArea[], OrgError>({ queryKey: keys.areas(orgId), queryFn: () => orThrow(fetchPatientAreas(orgId)), retry: false });
/** One audit row per read, so nothing repeats it on its own. */
export const useAssignCandidates = (orgId: string) =>
  useQuery<AssignCandidates, OrgError>({ queryKey: keys.assignCandidates(orgId), queryFn: () => orThrow(fetchAssignCandidates(orgId)), retry: false, refetchOnWindowFocus: false });
/** The server's preview of "apply the team" (owner and manager): which pairs are still missing. Writes nothing. */
export const useTeamGap = (orgId: string, teamId: string | null, isEnabled: boolean) =>
  useQuery<BulkAssignResult, OrgError>({ queryKey: keys.teamGap(orgId, teamId ?? ""), queryFn: () => orThrow(previewTeam(teamId ?? "")), enabled: isEnabled && teamId !== null, retry: false });
export const useAssignmentHistory = (orgId: string, scope: AssignmentScope, isEnabled: boolean) =>
  useQuery<AuditEntry[], OrgError>({ queryKey: keys.assignmentHistory(orgId, "memberId" in scope ? `m:${scope.memberId}` : `p:${scope.orgPatientId}`), queryFn: () => orThrow(fetchAssignmentHistory(orgId, scope)), enabled: isEnabled, retry: false });
/** One `staff_load_read` audit row per read: only a new range or a change made on the screen reads again. */
export const useStaffLoad = (orgId: string, from: string, to: string) =>
  useQuery<StaffLoad, OrgError>({ queryKey: keys.staffLoad(orgId, from, to), queryFn: () => orThrow(fetchStaffLoad(orgId, from, to)), retry: false, refetchOnWindowFocus: false, staleTime: Infinity });
export const useNotifyRules = (orgId: string) => useQuery<NotifyRule[], OrgError>({ queryKey: keys.notifyRules(orgId), queryFn: () => orThrow(fetchNotifyRules(orgId)), retry: false });
export const useMyNotifyPrefs = (orgId: string, userId: string | null) =>
  useQuery<NotifyPrefs, OrgError>({ queryKey: keys.notifyPrefs(orgId, userId), queryFn: () => orThrow(fetchMyNotifyPrefs(orgId)), retry: false });
/** How often the bell asks again while the console is open; a failed read draws no counter. */
const DELIVERIES_EVERY_MS = 60_000;
export const useMyDeliveries = (orgId: string, userId: string | null) =>
  useQuery<Deliveries, OrgError>({ queryKey: keys.deliveries(orgId, userId), queryFn: () => orThrow(fetchMyDeliveries(orgId)), retry: false, refetchInterval: DELIVERIES_EVERY_MS });
