import { useQuery } from "@tanstack/react-query";
import { localDay, startOfDay, weekRange } from "../lib/format";
import { canManageStaff } from "../lib/staffModel";
import { fetchResolvedAlerts } from "../services/alerts";
import { orThrow } from "../services/call";
import { fetchFamilySeats } from "../services/familySeats";
import type { OrgError } from "../services/errors";
import { fetchGroupDetail } from "../services/groupDetail";
import { fetchConsents, fetchGroupConsents, fetchPatientByGroup, fetchPatients, fetchStaffLinks } from "../services/patients";
import { fetchLastVisits, fetchPendingInvites, fetchScheduledShifts, fetchSeatUsage, fetchStaff } from "../services/staff";
import type { GroupConsent, GroupDetail, OrgAlert, OrgPatient, PendingInvite, SeatUsage, FamilySeat, StaffLink, StaffMember, StaffShift, StaffVisit } from "../types/org";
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
export const usePatients = (orgId: string) => useQuery<OrgPatient[], OrgError>({ queryKey: keys.patients(orgId), queryFn: () => orThrow(fetchPatients(orgId)) });
export const usePatient = (orgId: string, groupId: string) =>
  useQuery<{ patient: OrgPatient | null }, OrgError>({ queryKey: keys.patient(orgId, groupId), queryFn: () => orThrow(fetchPatientByGroup(orgId, groupId)) });
export const useConsents = (orgId: string) => useQuery<GroupConsent[], OrgError>({ queryKey: keys.consents(orgId), queryFn: () => orThrow(fetchConsents(orgId)) });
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
