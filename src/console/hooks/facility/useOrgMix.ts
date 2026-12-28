import { useQuery } from "@tanstack/react-query";
import { useOrg } from "../../auth/orgContext";
import { isHomeCarePlace } from "../../components/shell/facilityRail";
import { useConsoleLocation } from "../../routes/location";
import { fetchHasHomeCare } from "../../services/facility/mix";
import { facilityKeys } from "./keys";
import { useFacilityMode } from "./useFacilityMode";

/** `homeCare`: no facility mode. `mixed`: facility mode, and people looked after at home too. `facilityOnly`: residents only. */
export type OrgMix = "homeCare" | "mixed" | "facilityOnly";
export interface OrgMixState { mix: OrgMix; isModePending: boolean; isMixPending: boolean }

const MIX_STALE_MS = 5 * 60_000;

/**
 * What kind of organisation the console is showing. The register is asked only once facility mode is known to be on;
 * while it is being read, and whenever it cannot be read, the answer is `mixed` (nothing is hidden on a doubt).
 */
export function useOrgMix(): OrgMixState {
  const { selectedOrgId } = useOrg();
  const mode = useFacilityMode();
  const query = useQuery({
    queryKey: facilityKeys.homeCare(selectedOrgId ?? ""),
    queryFn: () => fetchHasHomeCare(selectedOrgId ?? ""),
    enabled: selectedOrgId !== null && mode.isOn,
    staleTime: MIX_STALE_MS,
    gcTime: Infinity,
    retry: false,
  });
  const mix: OrgMix = !mode.isOn ? "homeCare" : query.data === false ? "facilityOnly" : "mixed";
  return { mix, isModePending: mode.isPending, isMixPending: mode.isOn && query.isPending };
}

/**
 * Whether the rail (and what follows it) speaks the facility's words only. Not on a home-care page somebody typed the
 * address of: there the rail stays as it was, so the page one is on never leaves the menu.
 */
export function useIsFacilityRail(): boolean {
  const { path, query } = useConsoleLocation();
  const { mix } = useOrgMix();
  return mix === "facilityOnly" && !isHomeCarePlace(path, query.get("view"));
}
