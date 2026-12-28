import { ListChecks, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FormEditor } from "../../../components/facility/assessments/FormEditor";
import { FormTable, type FormAction } from "../../../components/facility/assessments/FormTable";
import { PublishDialog } from "../../../components/facility/assessments/PublishDialog";
import { ConfirmDialog } from "../../../components/facility/ConfirmDialog";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { RefreshButton } from "../../../components/facility/meds/MedsBits";
import { Button } from "../../../components/ui/Button";
import { FilterChip } from "../../../components/ui/FilterChip";
import { Notice } from "../../../components/ui/Notice";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { assessmentKeys, useAssessmentForms } from "../../../hooks/facility/assessmentQueries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { canManageStaff } from "../../../lib/staffModel";
import { archiveAssessmentForm } from "../../../services/facility/assessments";
import { isMissingFunction } from "../../../services/facility/call";
import "../../../styles/g2bAssess.css";
import type { FormListItem } from "../../../types/facilityG2bAssess";
import { FACILITY_PATHS } from "../../facilityPaths";
import { ConsoleLink } from "../../Redirect";

type Open = { kind: "editor"; formId: string | null } | { kind: FormAction; form: FormListItem } | null;

/** The facility's own assessment forms: write, publish, archive. Premuri brings no form and no reading of a score. */
export function AssessmentFormsPage() {
  return <FacilityFrame>{() => <Forms />}</FacilityFrame>;
}

function Forms() {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const [isArchivedShown, setIsArchivedShown] = useState(false);
  const [open, setOpen] = useState<Open>(null);
  const list = useAssessmentForms(orgId, isArchivedShown);
  const off = <Notice tone="info" icon="clock">{t("facility.g2.unavailable")}</Notice>;
  if (!list.data) {
    if (!list.error) return <LoadingState />;
    return isMissingFunction(list.error) ? off : <LoadError error={list.error} onRetry={() => void list.refetch()} />;
  }
  /* Switched off in the facility's own settings: said so, with the way there for those who may change it. */
  if (!list.data.isEnabled) {
    return (
      <Notice tone="info" action={canManageStaff(role) ? <ConsoleLink className="pc-link" to={FACILITY_PATHS.settings}>{t("facility.g2bAssess.openSettings")}</ConsoleLink> : undefined}>
        {t("facility.g2bAssess.switchedOff")}
      </Notice>
    );
  }
  const { canEdit, items } = list.data;
  const close = () => setOpen(null);
  const newForm = canEdit ? (
    <Button size="sm" onClick={() => setOpen({ kind: "editor", formId: null })}>
      <Plus size={16} aria-hidden="true" />
      {t("facility.g2bAssess.newForm")}
    </Button>
  ) : null;
  return (
    <section className="pc-card pc-panel" aria-label={t("facility.menu.assessmentForms")}>
      <div className="pc-panel__bar pc-assess-bar">
        <div className="pc-filters">
          <FilterChip isOn={isArchivedShown} onChange={setIsArchivedShown}>{t("facility.g2bAssess.showArchived")}</FilterChip>
        </div>
        <div className="pc-actions">
          <RefreshButton isBusy={list.isFetching} onRefresh={() => void list.refetch()} />
          {newForm}
        </div>
      </div>
      {items.length === 0 ? (
        <EmptyState icon={ListChecks} title={t("facility.g2bAssess.empty")} body={canEdit ? t("facility.g2bAssess.emptyBody") : undefined} />
      ) : (
        <FormTable forms={items} canEdit={canEdit} onAction={(action, form) => setOpen(action === "edit" ? { kind: "editor", formId: form.id } : { kind: action, form })} />
      )}
      {open?.kind === "editor" ? <FormEditor formId={open.formId} onClose={close} /> : null}
      {open?.kind === "publish" ? <PublishDialog form={open.form} onClose={close} /> : null}
      {open?.kind === "archive" ? (
        <ConfirmDialog
          title={t("facility.g2bAssess.archive.title", { title: open.form.title })}
          confirmLabel={t("facility.g2bAssess.actions.archive")}
          isDanger
          refresh={[assessmentKeys.formsOf(orgId)]}
          onConfirm={() => archiveAssessmentForm(open.form.id)}
          onClose={close}
        >
          <p>{t("facility.g2bAssess.archive.body")}</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}
