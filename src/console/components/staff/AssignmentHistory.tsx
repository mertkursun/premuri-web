import { useTranslation } from "react-i18next";
import { useAssignmentHistory, usePatients } from "../../hooks/orgQueries";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useStaffNames } from "../../hooks/useStaffNames";
import { canManageStaff } from "../../lib/staffModel";
import type { AssignmentScope } from "../../services/audit";
import { LoadError, LoadingState } from "../ui/states";
import { Tag } from "../ui/Tag";

/**
 * Who was assigned and removed, when and by whom (gap plan G12): the audit rows of a person's seats or of a patient's staff.
 * Owner and manager only; for everybody else nothing is read and nothing is drawn.
 */
export function AssignmentHistory({ scope, className = "pc-col-12" }: { scope: AssignmentScope; className?: string }) {
  const { t } = useTranslation("console");
  const { orgId, role, format } = useOrgScope();
  const isAllowed = canManageStaff(role);
  const history = useAssignmentHistory(orgId, scope, isAllowed);
  const patients = usePatients(orgId).data;
  const names = useStaffNames();
  if (!isAllowed) return null;
  const isPerson = "memberId" in scope;
  /* On a person's page each row names the patient, on a patient's page the person. */
  const subject = (orgPatientId: string | null, memberId: string | undefined): string =>
    isPerson ? (patients?.find((patient) => patient.id === orgPatientId)?.displayName ?? t("staffDetail.group")) : memberId ? names.byMember(memberId) : t("common.colleague");
  return (
    <section className={`pc-card pc-block ${className}`} aria-labelledby="history-title">
      <h2 className="pc-subtitle" id="history-title">{t("history.title")}</h2>
      {!history.data ? (history.error ? <LoadError error={history.error} onRetry={() => void history.refetch()} /> : <LoadingState />) : null}
      {history.data?.length === 0 ? <p className="pc-caption">{t(isPerson ? "history.emptyPerson" : "history.emptyPatient")}</p> : null}
      <ul className="pc-lines">
        {(history.data ?? []).map((entry) => (
          <li key={entry.id}>
            <Tag tone={entry.action === "staff_assign" ? "success" : "neutral"}>{t(entry.action === "staff_assign" ? "history.assigned" : "history.removed")}</Tag>
            <span className="pc-lines__grow">{subject(entry.orgPatientId, entry.detail.member_id)}</span>
            <span className="pc-caption pc-num">{t("history.by", { name: names.byUser(entry.actorUserId), date: format.date(entry.occurredAt) })}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
