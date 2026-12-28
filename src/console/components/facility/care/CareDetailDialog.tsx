import { useState } from "react";
import { useTranslation } from "react-i18next";
import { usePlanVersions } from "../../../hooks/facility/carePlanVersionQueries";
import { useCarePlan } from "../../../hooks/facility/gaps2Queries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { isMissingFunction } from "../../../services/facility/call";
import type { CarePlanItem, CareResident } from "../../../types/facilityGaps2";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { Notice } from "../../ui/Notice";
import { Segment } from "../../ui/Segment";
import { LoadError, LoadingState } from "../../ui/states";
import { CareLogList } from "./CareLogList";
import { CarePlanEditor } from "./CarePlanEditor";
import { CarePlanItemDialog } from "./CarePlanItemDialog";
import { PlanApproveDialog } from "./plan/PlanApproveDialog";
import { PlanDraftEditor } from "./plan/PlanDraftEditor";
import { PlanVersionSection } from "./plan/PlanVersionSection";
import { PlanVersionView } from "./plan/PlanVersionView";

type CareTab = "logs" | "plan";
type PlanStep = { kind: "draft" } | { kind: "approve" } | { kind: "view"; planId: string };

/** A resident's care: the records of the chosen day and the care plan. The plan is read only when its tab is opened. */
export function CareDetailDialog({ resident, onClose }: { resident: CareResident; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [tab, setTab] = useState<CareTab>("logs");
  const [editing, setEditing] = useState<{ item: CarePlanItem | null } | null>(null);
  const [step, setStep] = useState<PlanStep | null>(null);
  const plan = useCarePlan(orgId, resident.orgPatientId, tab === "plan");
  /* Versions (§13.6). Not opened on the server, an error or the switch off: the plan is edited directly, as before. */
  const versions = usePlanVersions(orgId, resident.orgPatientId, tab === "plan");
  const approval = versions.data?.approvalEnabled ? versions.data : null;
  const back = () => setStep(null);
  if (approval && plan.data && step?.kind === "draft") return <PlanDraftEditor plan={plan.data} draft={approval.draft} onClose={back} />;
  if (approval?.draft && approval.canApprove && plan.data && step?.kind === "approve") return <PlanApproveDialog plan={plan.data} draft={approval.draft} onClose={back} />;
  if (approval && step?.kind === "view") return <PlanVersionView planId={step.planId} onClose={back} />;
  if (editing) return <CarePlanItemDialog orgPatientId={resident.orgPatientId} item={editing.item} onClose={() => setEditing(null)} />;
  return (
    <Dialog title={t("facility.dailyCare.detail.title", { name: resident.displayName })} onClose={onClose} isWide>
      <div className="pc-stack pc-g2b-caredetail">
        <Segment label={t("facility.dailyCare.detail.view")} value={tab} options={[{ value: "logs", label: t("facility.dailyCare.detail.logs"), count: resident.logs.length }, { value: "plan", label: t("facility.dailyCare.detail.plan") }]} onChange={setTab} />
        {tab === "logs" ? (
          <CareLogList logs={resident.logs} />
        ) : !plan.data || versions.isLoading ? (
          plan.error ? (isMissingFunction(plan.error) ? <Notice tone="info" icon="clock">{t("facility.g2.unavailable")}</Notice> : <LoadError error={plan.error} onRetry={() => void plan.refetch()} />) : <LoadingState />
        ) : approval ? (
          <PlanVersionSection plan={plan.data} versions={approval} onDraft={() => setStep({ kind: "draft" })} onApprove={() => setStep({ kind: "approve" })} onView={(planId) => setStep({ kind: "view", planId })} />
        ) : (
          <CarePlanEditor plan={plan.data} onEdit={(item) => setEditing({ item })} />
        )}
      </div>
      <div className="pc-dialog__actions">
        <Button variant="ghost" onClick={onClose}>{t("common.close")}</Button>
      </div>
    </Dialog>
  );
}
