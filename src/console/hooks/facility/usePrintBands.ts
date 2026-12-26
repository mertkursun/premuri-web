import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchPrintBands, issueResidentToken } from "../../services/facility/wristbandTokens";
import type { PrintBandList } from "../../types/facilityMeds";
import { facilityKeys as keys } from "./keys";

/**
 * The residents with their wristband codes, for as long as the print view is mounted: asked once when it opens
 * (one audit row), never again by itself, and dropped from the cache the moment the view closes (`gcTime: 0`).
 */
export const usePrintBands = (orgId: string, facilityId: string, unitId: string | null) =>
  useQuery<PrintBandList, OrgError>({
    queryKey: keys.wristbandPrint(orgId, facilityId, unitId),
    queryFn: () => orThrow(fetchPrintBands(facilityId, unitId)),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: Infinity,
    gcTime: 0,
  });

export interface IssueProgress { done: number; total: number }

/**
 * Makes the missing codes one resident at a time and keeps them in the state of the view that asked (gone when it closes).
 * Stops at the first refusal; what was made before it stays.
 */
export function useIssueMissing(orgId: string) {
  const client = useQueryClient();
  const [fresh, setFresh] = useState<ReadonlyMap<string, string>>(() => new Map());
  const [progress, setProgress] = useState<IssueProgress | null>(null);
  const [error, setError] = useState<OrgError | null>(null);
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
  const issue = useCallback(
    async (orgPatientIds: readonly string[]) => {
      setError(null);
      let done = 0;
      for (const orgPatientId of orgPatientIds) {
        if (!isMounted.current) break;
        setProgress({ done, total: orgPatientIds.length });
        const result = await issueResidentToken(orgPatientId);
        if (!result.ok) {
          if (isMounted.current) setError(result.error);
          break;
        }
        const token = result.data;
        done += 1;
        if (isMounted.current) setFresh((before) => new Map([...before, [orgPatientId, token]]));
      }
      if (isMounted.current) setProgress(null);
      /* The list behind the view says who has a code; that call carries no codes. */
      if (done > 0) void client.invalidateQueries({ queryKey: keys.wristbandsOf(orgId) });
    },
    [client, orgId],
  );
  return { fresh, progress, error, issue };
}
