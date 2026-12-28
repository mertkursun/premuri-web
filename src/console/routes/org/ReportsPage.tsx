import { OrgSummary } from "../../components/reports/OrgSummary";
import { PatientReport } from "../../components/reports/PatientReport";
import { ServiceStatementCard } from "../../components/reports/ServiceStatementCard";
import { LoadError, LoadingState } from "../../components/ui/states";
import { useIsFacilityRail } from "../../hooks/facility/useOrgMix";
import { useConsents, usePatients } from "../../hooks/orgQueries";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useReportWords } from "../../hooks/useReportWords";
import { openGroupIds, livePatients } from "../../lib/patientsModel";
import { canManageStaff } from "../../lib/staffModel";
import { useConsoleLocation } from "../location";

/** `/console/reports` (E39); `?patient=<groupId>` preselects a patient. */
export function ReportsPage() {
  const { orgId, role } = useOrgScope();
  const { query } = useConsoleLocation();
  const words = useReportWords();
  /* The monthly service statement counts home visits: an organisation that runs a facility only has none. */
  const hasHomeVisits = !useIsFacilityRail();
  const patients = usePatients(orgId);
  const consents = useConsents(orgId);
  const error = patients.error ?? consents.error;
  if (!patients.data || !consents.data) return error ? <LoadError error={error} onRetry={() => [patients, consents].forEach((read) => void read.refetch())} /> : <LoadingState />;
  return (
    <div className="pc-grid">
      <PatientReport patients={livePatients(patients.data)} openGroups={openGroupIds(patients.data, consents.data)} initialGroup={query.get("patient") ?? ""} words={words}>
        <OrgSummary words={words} />
      </PatientReport>
      {canManageStaff(role) && hasHomeVisits ? <ServiceStatementCard patients={livePatients(patients.data)} /> : null}
    </div>
  );
}
