import { useModeGoneWatch } from "../../../hooks/facility/useFacilityMode";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { FACILITY_PATHS } from "../../facilityPaths";
import { NotFoundPage } from "../NotFoundPage";
import { AdmitPage } from "./AdmitPage";
import { BedMapPage } from "./BedMapPage";
import { BoardPage } from "./BoardPage";
import { ControlledPage } from "./ControlledPage";
import { DutySessionsPage } from "./DutySessionsPage";
import { FacilitySettingsPage } from "./FacilitySettingsPage";
import { HandoverPage } from "./HandoverPage";
import { MarPage } from "./MarPage";
import { OrdersPage } from "./OrdersPage";
import { ResidentsPage } from "./ResidentsPage";
import { RosterPage } from "./RosterPage";
import { StructurePage } from "./StructurePage";
import { UnitStaffPage } from "./UnitStaffPage";
import { WristbandsPage } from "./WristbandsPage";
import "../../../styles/facility.css";

/** The page of a facility address (the gate has already said that the mode is on). */
export function FacilityPages({ path }: { path: string }) {
  const { orgId } = useOrgScope();
  useModeGoneWatch(orgId);
  if (path === FACILITY_PATHS.board) return <BoardPage />;
  if (path === FACILITY_PATHS.beds) return <BedMapPage />;
  if (path === FACILITY_PATHS.structure) return <StructurePage />;
  if (path === FACILITY_PATHS.settings) return <FacilitySettingsPage />;
  if (path === FACILITY_PATHS.residents) return <ResidentsPage />;
  if (path === FACILITY_PATHS.admit) return <AdmitPage />;
  if (path === FACILITY_PATHS.roster) return <RosterPage />;
  if (path === FACILITY_PATHS.duty) return <DutySessionsPage />;
  if (path === FACILITY_PATHS.unitStaff) return <UnitStaffPage />;
  if (path === FACILITY_PATHS.meds) return <MarPage />;
  if (path === FACILITY_PATHS.orders) return <OrdersPage />;
  if (path === FACILITY_PATHS.controlled) return <ControlledPage />;
  if (path === FACILITY_PATHS.wristbands) return <WristbandsPage />;
  if (path === FACILITY_PATHS.handover) return <HandoverPage />;
  return <NotFoundPage />;
}
