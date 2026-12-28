import { lazy, Suspense, type ReactNode } from "react";
import { LiveAlertsContext } from "../../hooks/liveContext";
import { useSosNotifications } from "../../hooks/useAlertNotifications";
import { useOrgAlertsRealtime } from "../../hooks/useOrgAlertsRealtime";
import { useOrgScope } from "../../hooks/useOrgScope";
import { isFacilityPath } from "../facilityPaths";
import { PATHS } from "../paths";
import { Redirect } from "../Redirect";
import { LoadingState } from "../../components/ui/states";
import { AlertsPage } from "./AlertsPage";
import { FacilityGate } from "./facility/FacilityGate";
import { IMPORT_PATH } from "../importPath";
import { INSPECTION_PATH } from "../inspectionPath";
import { ImportGate } from "./ImportGate";
import { InspectionGate } from "./InspectionGate";
import { HomeGate } from "./HomeGate";
import { NewPatientPage } from "./NewPatientPage";
import { NotFoundPage } from "./NotFoundPage";
import { PageBoundary } from "./PageBoundary";
import { PatientPage } from "./PatientPage";
import { StaffMemberPage } from "./StaffMemberPage";
import { StaffPage } from "./StaffPage";

/* Screens that are not part of the daily watch load when they are first opened. */
const SchedulePage = lazy(() => import("./SchedulePage").then((module) => ({ default: module.SchedulePage })));
const VisitsPage = lazy(() => import("./VisitsPage").then((module) => ({ default: module.VisitsPage })));
const ReportsPage = lazy(() => import("./ReportsPage").then((module) => ({ default: module.ReportsPage })));
const AuditPage = lazy(() => import("./AuditPage").then((module) => ({ default: module.AuditPage })));
const BillingPage = lazy(() => import("./BillingPage").then((module) => ({ default: module.BillingPage })));
const SettingsPage = lazy(() => import("./SettingsPage").then((module) => ({ default: module.SettingsPage })));
const BulkAssignPage = lazy(() => import("./BulkAssignPage").then((module) => ({ default: module.BulkAssignPage })));
const TeamsPage = lazy(() => import("./TeamsPage").then((module) => ({ default: module.TeamsPage })));
const StaffLoadPage = lazy(() => import("./StaffLoadPage").then((module) => ({ default: module.StaffLoadPage })));
const LAZY_PAGES: Readonly<Record<string, () => ReactNode>> = {
  [PATHS.schedule]: () => <SchedulePage />,
  [PATHS.visits]: () => <VisitsPage />,
  [PATHS.reports]: () => <ReportsPage />,
  [PATHS.audit]: () => <AuditPage />,
  [PATHS.billing]: () => <BillingPage />,
  [PATHS.settings]: () => <SettingsPage />,
  [PATHS.staffAssign]: () => <BulkAssignPage />,
  [PATHS.teams]: () => <TeamsPage />,
  [PATHS.staffLoad]: () => <StaffLoadPage />,
};

/** One live connection for the whole console session of an organization; pages, rail badge and tab title read it. */
export function LiveAlertsProvider({ children }: { children: ReactNode }) {
  const { orgId } = useOrgScope();
  const live = useOrgAlertsRealtime(orgId);
  useSosNotifications(live.alerts);
  return <LiveAlertsContext value={live}>{children}</LiveAlertsContext>;
}

const idUnder = (path: string, base: string): string | null => (path.startsWith(`${base}/`) ? decodeURIComponent(path.slice(base.length + 1)) : null);

/** The page of a console path, behind a boundary of its own: a page that fails leaves the shell and the way out in place. */
export function OrgPage({ path }: { path: string }) {
  return (
    <PageBoundary key={path}>
      <PageFor path={path} />
    </PageBoundary>
  );
}

/** Facility addresses go through the mode gate; with the mode off they are whatever they were before (`LegacyPageFor`). */
function PageFor({ path }: { path: string }) {
  if (isFacilityPath(path)) return <FacilityGate path={path} otherwise={<LegacyPageFor path={path} />} />;
  return <LegacyPageFor path={path} />;
}

/** An address without a page says so (E61). */
function LegacyPageFor({ path }: { path: string }) {
  if (path === PATHS.home) return <HomeGate />;
  if (path === PATHS.alerts) return <AlertsPage />;
  /* The list of care groups is a view of the overview (DESIGN-CONSOLE §8.6). */
  if (path === PATHS.patients) return <Redirect to={`${PATHS.home}?view=manage`} />;
  if (path === PATHS.patientsNew) return <NewPatientPage />;
  if (path === PATHS.staff) return <StaffPage />;
  if (path === IMPORT_PATH) return <ImportGate />;
  if (path === INSPECTION_PATH) return <InspectionGate />;
  const lazyPage = LAZY_PAGES[path];
  if (lazyPage) return <Suspense fallback={<LoadingState />}>{lazyPage()}</Suspense>;
  const groupId = idUnder(path, PATHS.patients);
  if (groupId) return <PatientPage key={groupId} groupId={groupId} />;
  const memberId = idUnder(path, PATHS.staff);
  if (memberId) return <StaffMemberPage key={memberId} memberId={memberId} />;
  return <NotFoundPage />;
}
