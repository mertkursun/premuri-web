import { ArrowLeft, Eye, FileText, Pencil, Plus, UserRound } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import { GroupAlerts, ShiftList, VisitList } from "../../components/patient/ActivityCards";
import { CareNotePhotosCard } from "../../components/patient/CareNotePhotosCard";
import { CheckinStrip } from "../../components/patient/CheckinStrip";
import { ConsentPanel } from "../../components/patient/ConsentPanel";
import { ContactsCard } from "../../components/patient/ContactsCard";
import { DosePanel } from "../../components/patient/DosePanel";
import { EditPatientDialog } from "../../components/patient/EditPatientDialog";
import { FamilyInvitePanel } from "../../components/patient/FamilyInvitePanel";
import { PatientAiActions } from "../../components/patient/PatientAiActions";
import { TeamCard } from "../../components/patient/TeamCard";
import { AssignmentHistory } from "../../components/staff/AssignmentHistory";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { EmptyState, LoadError, LoadingState } from "../../components/ui/states";
import { VisitTaskEditor } from "../../components/visits/VisitTaskEditor";
import { useGroupConsents, useGroupDetail, usePatient, usePatientAreas } from "../../hooks/orgQueries";
import { useImportState } from "../../hooks/useImportState";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useStaffNames } from "../../hooks/useStaffNames";
import { sortDays } from "../../lib/detailModel";
import { currentConsent } from "../../services/patients";
import type { GroupConsent, GroupDetail, OrgPatient } from "../../types/org";
import { PATHS, withQuery } from "../paths";
import { ConsoleLink } from "../Redirect";

/* Comes with the list import: its texts and the card load only while that is switched on. */
const OrgContactsCard = lazy(() => import("../../components/import/OrgContactsCard").then((module) => ({ default: module.OrgContactsCard })));

/** `/console/patients/:groupId` (E33). Register and consent first; the clinical read runs only for a group with consent. */
export function PatientPage({ groupId }: { groupId: string }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const patient = usePatient(orgId, groupId);
  const consents = useGroupConsents(orgId, groupId);
  const areas = usePatientAreas(orgId);
  const hasOrgContacts = useImportState(orgId).data?.isOpen === true;
  const [isEditing, setIsEditing] = useState(false);
  const error = patient.error ?? consents.error;
  if ((!patient.data || !consents.data) && error) return <LoadError error={error} onRetry={() => [patient, consents].forEach((read) => void read.refetch())} />;
  if (!patient.data || !consents.data) return <LoadingState />;
  const back = (
    <ConsoleLink className="pc-link" to={PATHS.home}>
      <ArrowLeft size={16} aria-hidden="true" />
      {t("detail.back")}
    </ConsoleLink>
  );
  if (!patient.data.patient) return <EmptyState icon={UserRound} title={t("detail.notFound")} body={t("detail.notFoundBody")} action={back} />;
  const consent = currentConsent(consents.data);
  const record = patient.data.patient;
  const hasAccess = consent?.status === "granted" && record.status === "active";
  /* A patient that left the organization keeps its register entry as it was. */
  const canEdit = record.status === "active" || record.status === "pending_consent";
  return (
    <div className="pc-stack">
      {back}
      <header className="pc-pagebar">
        <div>
          <h2 className="pc-title">{record.displayName}</h2>
          <p className="pc-caption">{[record.externalRef, areas.data?.find((row) => row.orgPatientId === record.id)?.areaLabel, record.addressLine].filter(Boolean).join(" · ") || t("detail.noAddress")}</p>
        </div>
        {hasAccess || canEdit ? (
          <div className="pc-actions">
            {canEdit ? (
              <Button variant="ghost" onClick={() => setIsEditing(true)}>
                <Pencil size={16} aria-hidden="true" />
                {t("patientEdit.open")}
              </Button>
            ) : null}
            {hasAccess ? (
              <>
                <PatientAiActions orgPatientId={record.id} name={record.displayName} canAddContact={hasOrgContacts && canEdit} />
                <ConsoleLink className="pc-btn pc-btn--outline pc-btn--md" to={withQuery(PATHS.reports, { patient: groupId })}>
                  <FileText size={16} aria-hidden="true" />
                  {t("detail.report")}
                </ConsoleLink>
                <ConsoleLink className="pc-btn pc-btn--soft pc-btn--md" to={withQuery(PATHS.schedule, { new: groupId })}>
                  <Plus size={16} aria-hidden="true" />
                  {t("detail.addShift")}
                </ConsoleLink>
              </>
            ) : null}
          </div>
        ) : null}
      </header>
      {isEditing ? <EditPatientDialog patient={record} groupId={groupId} areas={areas.data} onClose={() => setIsEditing(false)} /> : null}
      {hasAccess ? <WithConsent patient={record} groupId={groupId} consent={consent} /> : <WithoutConsent patient={record} groupId={groupId} consent={consent} />}
      {hasOrgContacts ? <div id="org-contacts"><Suspense fallback={null}><OrgContactsCard orgPatientId={record.id} canEdit={canEdit} /></Suspense></div> : null}
      {record.status === "active" ? <VisitTaskEditor orgPatientId={record.id} /> : null}
      <AssignmentHistory scope={{ orgPatientId: record.id }} />
    </div>
  );
}

interface SectionProps { patient: OrgPatient; groupId: string; consent: GroupConsent | null }

function WithoutConsent({ patient, groupId, consent }: SectionProps) {
  const { t } = useTranslation("console");
  const isClosed = patient.status === "archived" || patient.status === "detached";
  if (isClosed) return <Notice tone="lock">{t(`detail.closed.${patient.status}`)}</Notice>;
  return (
    <>
      <Notice tone="lock">{t("detail.locked")}</Notice>
      <div className="pc-grid">
        <ConsentPanel patient={patient} groupId={groupId} consent={consent} />
        <section className="pc-card pc-block pc-col-7">
          <FamilyInvitePanel groupId={groupId} initialRole="patient" />
        </section>
        <ContactsCard groupId={groupId} isLocked />
      </div>
    </>
  );
}

function WithConsent({ patient, groupId, consent }: SectionProps) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const detail = useGroupDetail(orgId, groupId);
  /* The consent was withdrawn between the two reads: the server's word counts. */
  if (detail.error?.code === "ORG_CONSENT_REQUIRED") return <WithoutConsent patient={patient} groupId={groupId} consent={null} />;
  /* One tree for loading, error and data, so a dialog opened from the consent panel survives the clinical read. */
  return (
    <>
      {detail.data ? (
        <p className="pc-audit pc-num" role="note">
          <Eye size={16} aria-hidden="true" />
          {t("detail.audited", { time: format.time(new Date(detail.dataUpdatedAt).toISOString()) })}
        </p>
      ) : null}
      <div className="pc-grid">
        <div key="doses" className="pc-col-7">
          {detail.data ? <DosePanel doses={detail.data.doses} /> : detail.error ? <LoadError error={detail.error} onRetry={() => void detail.refetch()} /> : <LoadingState />}
        </div>
        <ConsentPanel key="consent" patient={patient} groupId={groupId} consent={consent} />
        {detail.data ? <ClinicalSections detail={detail.data} groupId={groupId} /> : null}
      </div>
    </>
  );
}

function ClinicalSections({ detail, groupId }: { detail: GroupDetail; groupId: string }) {
  const { format } = useOrgScope();
  const names = useStaffNames();
  const now = useNow();
  const nameOf = (userId: string) => detail.team.find((member) => member.userId === userId)?.name ?? names.byUser(userId);
  return (
    <>
      <GroupAlerts alerts={detail.openAlerts} format={format} now={now} />
      <CheckinStrip days={sortDays(detail)} format={format} />
      <VisitList visits={detail.visits} format={format} now={now} />
      <ShiftList shifts={detail.shifts} format={format} now={now} nameOf={nameOf} />
      <TeamCard team={detail.team} />
      <section className="pc-card pc-block pc-col-4">
        <FamilyInvitePanel groupId={groupId} />
      </section>
      <ContactsCard groupId={groupId} />
      <CareNotePhotosCard groupId={groupId} />
    </>
  );
}
