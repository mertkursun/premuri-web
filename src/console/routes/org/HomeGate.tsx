import { LoadingState } from "../../components/ui/states";
import { useOrgMix } from "../../hooks/facility/useOrgMix";
import { FACILITY_PATHS } from "../facilityPaths";
import { useConsoleLocation } from "../location";
import { Redirect } from "../Redirect";
import { OverviewPage } from "./OverviewPage";

/**
 * The home address. An organisation that only runs a facility lands on the facility board; everybody else, and every
 * view of the overview asked for by name (`?view=`), gets the overview as before. While the two cheap reads that
 * decide it are on their way the page waits, so the overview is not read (one audit row) only to be left again.
 * A read that fails is "the overview".
 */
export function HomeGate() {
  const { query } = useConsoleLocation();
  const { mix, isModePending, isMixPending } = useOrgMix();
  if (query.get("view") !== null) return <OverviewPage />;
  if (mix === "facilityOnly") return <Redirect to={FACILITY_PATHS.board} />;
  if (isModePending || isMixPending) return <LoadingState />;
  return <OverviewPage />;
}
