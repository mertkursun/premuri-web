import { useQueries, useQuery } from "@tanstack/react-query";
import { useOrg } from "../../auth/orgContext";
import { orThrow, orThrowPaged, type Paged } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchFacilityProfile } from "../../services/facility/profile";
import { fetchFacilities } from "../../services/facility/structure";
import type { Facility, FacilityKind, FacilityProfile } from "../../types/facility";
import { facilityKeys as keys } from "./keys";
import { useFacilityMode } from "./useFacilityMode";

/** One kind for the organisation: the shared kind of its open facilities, "mixed" when they differ, null with none. */
export function orgKindOf(kinds: readonly FacilityKind[]): FacilityKind | null {
  const [first] = kinds;
  if (first === undefined) return null;
  return kinds.every((kind) => kind === first) ? first : "mixed";
}

/**
 * The kind of the chosen organisation (CARE-HOME-API §10), for the shell. Nothing is read unless the cached mode
 * answer is on; the reads share the keys of the facility screens, so their cache answers here and the other way round.
 * Null while reading, on any failure and for an organisation without an open facility.
 */
export function useOrgFacilityKind(): FacilityKind | null {
  const { selectedOrgId } = useOrg();
  const { isOn } = useFacilityMode();
  const orgId = selectedOrgId ?? "";
  const isEnabled = isOn && selectedOrgId !== null;
  const facilities = useQuery<Paged<Facility>, OrgError, Facility[]>({
    queryKey: keys.facilities(orgId),
    queryFn: () => orThrowPaged(fetchFacilities(orgId)),
    select: (page) => page.rows.filter((facility) => !facility.isClosed),
    enabled: isEnabled,
  });
  const open = isEnabled ? (facilities.data ?? []) : [];
  const profiles = useQueries({
    queries: open.map((facility) => ({
      queryKey: keys.profile(orgId, facility.id),
      queryFn: (): Promise<FacilityProfile> => orThrow(fetchFacilityProfile(facility.id)),
    })),
  });
  const kinds = profiles.flatMap((profile) => (profile.data ? [profile.data.kind] : []));
  return kinds.length === open.length ? orgKindOf(kinds) : null;
}
