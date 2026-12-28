import { useTranslation } from "react-i18next";
import { PatternsPane } from "../../components/patterns/PatternsPane";
import { OrgSummary } from "../../components/reports/OrgSummary";
import { PatientReport } from "../../components/reports/PatientReport";
import { ServiceStatementCard } from "../../components/reports/ServiceStatementCard";
import { Segment } from "../../components/ui/Segment";
import { LoadError, LoadingState } from "../../components/ui/states";
import { useIsFacilityRail } from "../../hooks/facility/useOrgMix";
import { useConsents, usePatients } from "../../hooks/orgQueries";
import { useHasFeature } from "../../hooks/useConsoleAi";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useReportWords } from "../../hooks/useReportWords";
import { SUGGEST_NS } from "../../i18n/ns";
import { openGroupIds, livePatients } from "../../lib/patientsModel";
import { canManageStaff } from "../../lib/staffModel";
import { goTo, useConsoleLocation } from "../location";
import { PATHS, withQuery } from "../paths";

/** `/console/reports` (E39); `?patient=<groupId>` preselects a patient, `?view=patterns` is the incident patterns (the only way in). */
export function ReportsPage() {
  const { t } = useTranslation(SUGGEST_NS);
  const { query } = useConsoleLocation();
  if (!useHasFeature("patterns")) return <Reports />;
  const isPatterns = query.get("view") === "patterns";
  return (
    <div className="pc-stack">
      <Segment label={t("patterns.tabs")} value={isPatterns ? "patterns" : "reports"} options={[{ value: "reports", label: t("patterns.reports") }, { value: "patterns", label: t("patterns.patterns") }]} onChange={(next) => goTo(withQuery(PATHS.reports, { view: next === "patterns" ? "patterns" : null }), { replace: true })} />
      {isPatterns ? <PatternsPane /> : <Reports />}
    </div>
  );
}

function Reports() {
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
