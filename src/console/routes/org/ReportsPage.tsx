import { OrgSummary } from "../../components/reports/OrgSummary";
import { PatientReport } from "../../components/reports/PatientReport";
import { LoadError, SkeletonRows } from "../../components/ui/states";
import { useConsents, usePatients } from "../../hooks/orgQueries";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useReportWords } from "../../hooks/useReportWords";
import { openGroupIds, livePatients } from "../../lib/patientsModel";
import { useConsoleLocation } from "../location";

/** `/console/reports` (E39); `?patient=<groupId>` preselects a patient. */
export function ReportsPage() {
  const { orgId } = useOrgScope();
  const { query } = useConsoleLocation();
  const words = useReportWords();
  const patients = usePatients(orgId);
  const consents = useConsents(orgId);
  const error = patients.error ?? consents.error;
  if (!patients.data || !consents.data) return error ? <LoadError error={error} onRetry={() => [patients, consents].forEach((read) => void read.refetch())} /> : <SkeletonRows />;
  return (
    <div className="pc-grid">
      <PatientReport patients={livePatients(patients.data)} openGroups={openGroupIds(patients.data, consents.data)} initialGroup={query.get("patient") ?? ""} words={words}>
        <OrgSummary words={words} />
      </PatientReport>
    </div>
  );
}
