import { useQuery } from "@tanstack/react-query";
import { orThrow, orThrowPaged, type Paged } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchDutySessions, fetchMissedShifts, fetchOpenDuty } from "../../services/facility/duty";
import { fetchFacilityProfile, fetchResidentCare, fetchUnitServices } from "../../services/facility/profile";
import { fetchContacts, fetchOverview, fetchResidents } from "../../services/facility/residents";
import { fetchTemplates, fetchUnitShifts } from "../../services/facility/roster";
import { fetchCapabilities, fetchCoordinatorUnits, fetchTitles, fetchUnitStaff } from "../../services/facility/staff";
import { fetchFacilities, fetchStructure } from "../../services/facility/structure";
import type { CoordinatorUnit, DutySession, Facility, FacilityProfile, MissedShift, Resident, ResidentCare, UnitService, ResidentContact, ShiftTemplate, StaffCapabilityRow, StaffTitle, Structure, UnitOverview, UnitShift, UnitStaffLink } from "../../types/facility";
import { facilityKeys as keys } from "./keys";

const rows = <T,>(page: Paged<T>): T[] => page.rows;
/** A read that writes an audit row: once per mount and per change, never on focus or on a timer. */
const AUDITED = { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false, staleTime: Infinity } as const;

/** Facility reads. Errors arrive as `OrgError`, ready for a message. */
export const useFacilities = (orgId: string) => useQuery<Paged<Facility>, OrgError, Facility[]>({ queryKey: keys.facilities(orgId), queryFn: () => orThrowPaged(fetchFacilities(orgId)), select: rows });
export const useStructure = (orgId: string, facilityId: string) => useQuery<Structure, OrgError>({ queryKey: keys.structure(orgId, facilityId), queryFn: () => orThrow(fetchStructure(orgId, facilityId)) });
export const useOverview = (orgId: string, facilityId: string) => useQuery<UnitOverview[], OrgError>({ queryKey: keys.overview(orgId, facilityId), queryFn: () => orThrow(fetchOverview(facilityId)) });
export const useResidents = (orgId: string, facilityId: string) => useQuery<Resident[], OrgError>({ queryKey: keys.residents(orgId, facilityId), queryFn: () => orThrow(fetchResidents(facilityId)), ...AUDITED });
export const useContacts = (orgId: string, orgPatientId: string) => useQuery<ResidentContact[], OrgError>({ queryKey: keys.contacts(orgId, orgPatientId), queryFn: () => orThrow(fetchContacts(orgPatientId)) });
export const useUnitStaff = (orgId: string) => useQuery<Paged<UnitStaffLink>, OrgError, UnitStaffLink[]>({ queryKey: keys.unitStaff(orgId), queryFn: () => orThrowPaged(fetchUnitStaff(orgId)), select: rows });
export const useTitles = (orgId: string) => useQuery<Paged<StaffTitle>, OrgError, StaffTitle[]>({ queryKey: keys.titles(orgId), queryFn: () => orThrowPaged(fetchTitles(orgId)), select: rows });
export const useCapabilities = (orgId: string) => useQuery<Paged<StaffCapabilityRow>, OrgError, StaffCapabilityRow[]>({ queryKey: keys.capabilities(orgId), queryFn: () => orThrowPaged(fetchCapabilities(orgId)), select: rows });
export const useCoordinatorUnits = (orgId: string, isEnabled: boolean) =>
  useQuery<Paged<CoordinatorUnit>, OrgError, CoordinatorUnit[]>({ queryKey: keys.coordinatorUnits(orgId), queryFn: () => orThrowPaged(fetchCoordinatorUnits(orgId)), select: rows, enabled: isEnabled });
export const useTemplates = (orgId: string) => useQuery<Paged<ShiftTemplate>, OrgError, ShiftTemplate[]>({ queryKey: keys.templates(orgId), queryFn: () => orThrowPaged(fetchTemplates(orgId)), select: rows });
export const useUnitShifts = (orgId: string, unitId: string | null, monday: string, from: string, to: string) =>
  useQuery<Paged<UnitShift>, OrgError, UnitShift[]>({ queryKey: keys.shifts(orgId, unitId ?? "", monday), queryFn: () => orThrowPaged(fetchUnitShifts(orgId, unitId ?? "", from, to)), select: rows, enabled: unitId !== null });
export const useDutySessions = (orgId: string, from: string, to: string) => useQuery<Paged<DutySession>, OrgError>({ queryKey: keys.duty(orgId, from, to), queryFn: () => orThrowPaged(fetchDutySessions(orgId, from, to)) });
export const useOpenDuty = (orgId: string) => useQuery<Paged<DutySession>, OrgError, DutySession[]>({ queryKey: keys.openDuty(orgId), queryFn: () => orThrowPaged(fetchOpenDuty(orgId)), select: rows });

/** Reads of `…13` and `…14`: a failure is shown where the value would be and never retried behind the user's back. */
const OPTIONAL = { retry: false } as const;
export const useMissedShifts = (orgId: string, facilityId: string, from: string, to: string) => useQuery<MissedShift[], OrgError>({ queryKey: keys.missedDuty(orgId, facilityId, from, to), queryFn: () => orThrow(fetchMissedShifts(facilityId, from, to)), ...OPTIONAL });
export const useFacilityProfile = (orgId: string, facilityId: string) => useQuery<FacilityProfile, OrgError>({ queryKey: keys.profile(orgId, facilityId), queryFn: () => orThrow(fetchFacilityProfile(facilityId)), ...OPTIONAL });
export const useUnitServices = (orgId: string) => useQuery<Paged<UnitService>, OrgError, UnitService[]>({ queryKey: keys.unitServices(orgId), queryFn: () => orThrowPaged(fetchUnitServices(orgId)), select: rows, ...OPTIONAL });
export const useResidentCare = (orgId: string, orgPatientId: string) => useQuery<ResidentCare, OrgError>({ queryKey: keys.residentCare(orgId, orgPatientId), queryFn: () => orThrow(fetchResidentCare(orgPatientId)), ...OPTIONAL });
