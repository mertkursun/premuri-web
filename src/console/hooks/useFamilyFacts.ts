import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchFamilyFacts, type AiResult, type FamilyAsk, type FamilyFacts } from "../services/healthAi";
import { fetchContacts } from "../services/facility/residents";
import { fetchPatientContacts } from "../services/patientContacts";
import type { OrgError } from "../services/errors";
import { useOrgScope } from "./useOrgScope";

/* Every read writes an audit row, so it runs when the window opens or a choice changes, never by itself again. */
const ONCE = { staleTime: Infinity, gcTime: 0, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false } as const;

export interface FamilyContact { id: string; fullName: string; phone: string | null }

export function useFamilyFacts(ask: FamilyAsk) {
  const { orgId } = useOrgScope();
  return useQuery<AiResult<FamilyFacts>>({
    queryKey: ["pc", orgId, "aiFamilyFacts", ask.patientId, ask.kind, ask.sourceId, ask.includeDescription],
    queryFn: () => fetchFamilyFacts(ask),
    placeholderData: keepPreviousData,
    ...ONCE,
  });
}

/** The relatives of a resident, or the contacts the organisation keeps for a home-care patient. */
export function useFamilyContacts(patientId: string, isResident: boolean) {
  const { orgId } = useOrgScope();
  return useQuery<FamilyContact[], OrgError>({
    queryKey: ["pc", orgId, "aiFamilyContacts", patientId, isResident],
    queryFn: async () => {
      if (isResident) {
        const result = await fetchContacts(patientId);
        if (!result.ok) throw result.error;
        return result.data;
      }
      const result = await fetchPatientContacts(patientId);
      if (!result.ok) throw result.error;
      return result.data;
    },
    ...ONCE,
  });
}
