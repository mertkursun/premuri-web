import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { placeKey } from "../../lib/import/normalize";
import type { RowContext } from "../../lib/import/wizardSelectors";
import { orThrow, orThrowPaged, type Paged } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchFacilityProfile, fetchUnitServices } from "../../services/facility/profile";
import { fetchFacilities, fetchStructure } from "../../services/facility/structure";
import { fetchOrgCountry, fetchPeopleCount } from "../../services/import";
import type { Facility, FacilityProfile, ServiceType, Structure, UnitService } from "../../types/facility";
import { facilityKeys } from "../facility/keys";
import type { OrgMix } from "../facility/useOrgMix";
import { keys } from "../queryKeys";
import { useNow } from "../useNow";

/** The open facilities; an organisation that only looks after people at home is never asked for any. */
export function useImportFacilities(orgId: string, mix: OrgMix) {
  const query = useQuery<Paged<Facility>, OrgError, Facility[]>({ queryKey: facilityKeys.facilities(orgId), queryFn: () => orThrowPaged(fetchFacilities(orgId)), select: (page) => page.rows, enabled: mix !== "homeCare" });
  const open = useMemo(() => (query.data ?? []).filter((facility) => !facility.isClosed), [query.data]);
  return { query, open, isReady: mix === "homeCare" || query.data !== undefined };
}

/** What the facility of the list is and has: its kind, its units, rooms and beds, and the service of its units. */
export function useFacilityFacts(orgId: string, facilityId: string | null) {
  const id = facilityId ?? "";
  const isEnabled = facilityId !== null;
  const profile = useQuery<FacilityProfile, OrgError>({ queryKey: facilityKeys.profile(orgId, id), queryFn: () => orThrow(fetchFacilityProfile(id)), enabled: isEnabled, retry: false });
  const structure = useQuery<Structure, OrgError>({ queryKey: facilityKeys.structure(orgId, id), queryFn: () => orThrow(fetchStructure(orgId, id)), enabled: isEnabled });
  const services = useQuery<Paged<UnitService>, OrgError, UnitService[]>({ queryKey: facilityKeys.unitServices(orgId), queryFn: () => orThrowPaged(fetchUnitServices(orgId)), select: (page) => page.rows, enabled: isEnabled, retry: false });
  const knownServices = useMemo((): Readonly<Record<string, ServiceType>> => {
    const byUnit = new Map((services.data ?? []).map((item) => [item.unitId, item.serviceType]));
    return Object.fromEntries((structure.data?.units ?? []).flatMap((unit) => (byUnit.has(unit.id) ? [[placeKey(unit.name), byUnit.get(unit.id)]] : [])) as [string, ServiceType][]);
  }, [services.data, structure.data]);
  return { kind: profile.data?.kind ?? null, structure, knownServices, isReady: !isEnabled || (!profile.isPending && structure.data !== undefined && !services.isPending) };
}

/** Decides whether a phone may leave out its country code. */
export const useOrgCountry = (orgId: string): string => useQuery({ queryKey: keys.importCountry(orgId), queryFn: () => fetchOrgCountry(orgId), staleTime: Infinity }).data ?? "TR";

export function useRowContext(orgId: string, facts: ReturnType<typeof useFacilityFacts>): RowContext {
  const country = useOrgCountry(orgId);
  const thisYear = new Date(useNow()).getFullYear();
  const { kind, knownServices } = facts;
  return useMemo(() => ({ country, thisYear, facilityKind: kind, knownServices }), [country, thisYear, kind, knownServices]);
}

export const usePeopleCount = (orgId: string, facilityId: string | null, isEnabled: boolean) =>
  useQuery<number, OrgError>({ queryKey: keys.importPeople(orgId, facilityId), queryFn: () => orThrow(fetchPeopleCount(orgId, facilityId)), enabled: isEnabled });
