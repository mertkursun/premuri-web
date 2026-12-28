import { useQueries, useQuery } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useOrg } from "../auth/orgContext";
import { orThrow } from "../services/call";
import { fetchMetricScopes, type MetricScopes } from "../services/consoleAssist";
import type { OrgError } from "../services/errors";
import { fetchFacilityProfile } from "../services/facility/profile";
import type { FacilityProfile } from "../types/facility";
import type { Facility } from "../lib/assist/questions";
import type { HelpSection } from "../lib/assist/helpIndex";
import { facilityKeys } from "./facility/keys";
import { useAiState } from "./useConsoleAi";
import { keys } from "./queryKeys";

/**
 * What "Assistant" may offer. Nothing until the organisation has the feature, and "Ask a number" only once the server
 * answers for it too.
 */
export function useAssist() {
  const { selectedOrgId } = useOrg();
  const state = useAiState().data ?? null;
  const orgId = selectedOrgId ?? "";
  const isAskReleased = state?.features.includes("ask") === true;
  const scopes = useQuery<MetricScopes | null, OrgError>({
    queryKey: [...keys.settings(orgId), "metricScopes"],
    queryFn: () => fetchMetricScopes(orgId),
    enabled: isAskReleased && selectedOrgId !== null,
    staleTime: 60_000,
    retry: false,
  });
  return {
    state,
    scopes,
    hasAsk: isAskReleased && scopes.data !== null && (scopes.data !== undefined || scopes.isError),
    hasHelp: state?.features.includes("help") === true,
  };
}

/**
 * The facilities of the scopes with their kind; `list` is null while a kind is being read. A profile that cannot be
 * read is an error, never taken for a care centre: its questions would be the wrong ones.
 */
export function useAssistFacilities(scopes: MetricScopes | null): { list: Facility[] | null; hasFailed: boolean; retry: () => void } {
  const { selectedOrgId } = useOrg();
  const listed = scopes?.isFacilityMode ? scopes.facilities : [];
  const profiles = useQueries({
    queries: listed.map((facility) => ({
      queryKey: facilityKeys.profile(selectedOrgId ?? "", facility.id),
      queryFn: (): Promise<FacilityProfile> => orThrow(fetchFacilityProfile(facility.id)),
      retry: false,
    })),
  });
  const hasFailed = profiles.some((profile) => profile.isError && !profile.data);
  const retry = () => profiles.forEach((profile) => void (profile.isError && profile.refetch()));
  const kinds = profiles.flatMap((profile) => (profile.data ? [profile.data.kind] : []));
  const list = kinds.length === listed.length ? listed.map((facility, index): Facility => ({ ...facility, kind: kinds[index] === "rest_home" ? "rest_home" : "care_center" })) : null;
  return { list, hasFailed, retry };
}

/** The guide is its own chunk: read when the help pane is first shown. */
export function useGuide(isWanted: boolean) {
  const [sections, setSections] = useState<readonly HelpSection[] | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!isWanted || sections) return;
    let isLive = true;
    import("../lib/assist/helpIndex").then(
      (module) => isLive && setSections(module.HELP_SECTIONS),
      () => isLive && setHasFailed(true),
    );
    return () => {
      isLive = false;
    };
  }, [isWanted, sections, attempt]);
  return {
    sections,
    hasFailed,
    retry: () => {
      setHasFailed(false);
      setAttempt((current) => current + 1);
    },
  };
}

const watchOnline = (change: () => void) => {
  window.addEventListener("online", change);
  window.addEventListener("offline", change);
  return () => {
    window.removeEventListener("online", change);
    window.removeEventListener("offline", change);
  };
};
export const useIsOnline = (): boolean => useSyncExternalStore(watchOnline, () => navigator.onLine);
