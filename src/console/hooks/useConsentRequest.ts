import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { orThrow } from "../services/call";
import type { OrgError } from "../services/errors";
import { fetchConsentCandidates, requestConsent } from "../services/patients";
import type { ConsentCandidate } from "../types/org";
import { keys } from "./queryKeys";
import { useOrgAction } from "./useOrgAction";
import { useOrgScope } from "./useOrgScope";

/** Who can be asked for consent in the app, the choice, and the request itself. */
export function useConsentRequest(groupId: string, preferredUserId: string | null, onSent: () => void) {
  const { orgId } = useOrgScope();
  const client = useQueryClient();
  const [choice, setChoice] = useState<string | null>(null);
  const [isMissing, setIsMissing] = useState(false);
  const { run, isPending, error } = useOrgAction();
  const stale = [keys.consents(orgId), keys.patients(orgId), keys.overview(orgId)];
  /* A colleague may have been faster: the screen behind then shows the state it has now. */
  const refreshIfTaken = (failure: OrgError) => {
    if (failure.code === "ORG_CONSENT_EXISTS") stale.forEach((queryKey) => void client.invalidateQueries({ queryKey }));
  };
  const candidates = useQuery<ConsentCandidate[], OrgError>({
    queryKey: keys.candidates(orgId, groupId),
    queryFn: async () => {
      const result = await fetchConsentCandidates(groupId);
      if (!result.ok) refreshIfTaken(result.error);
      return orThrow(Promise.resolve(result));
    },
    retry: false,
    gcTime: 0,
    staleTime: 0,
  });
  const selected = candidates.data?.find((person) => person.userId === (choice ?? preferredUserId))?.userId ?? null;
  const select = (userId: string) => {
    setChoice(userId);
    setIsMissing(false);
  };
  const send = async () => {
    if (isPending) return;
    setIsMissing(selected === null);
    if (selected === null) return;
    const result = await run(() => requestConsent(groupId, selected), stale);
    if (result.ok) onSent();
    else refreshIfTaken(result.error);
  };
  return { candidates, selected, select, send, isMissing, isPending, error };
}
