import { useTranslation } from "react-i18next";
import { planRefreshKeys } from "../../../../hooks/facility/carePlanVersionQueries";
import { useOrgAction } from "../../../../hooks/useOrgAction";
import { useOrgScope } from "../../../../hooks/useOrgScope";
import { archivedOnApproval } from "../../../../lib/facility/careGap";
import { approvePlan } from "../../../../services/facility/carePlanVersions";
import type { PlanDraft } from "../../../../types/facilityG2bCare";
import type { CarePlan } from "../../../../types/facilityGaps2";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { Notice } from "../../../ui/Notice";
import { OrgErrorNotice } from "../../../ui/states";
import { PlanItemLines } from "./PlanItemLines";

/** Approval puts the draft in force: its items become the live plan, live items it does not name are archived. */
export function PlanApproveDialog({ plan, draft, onClose }: { plan: CarePlan; draft: PlanDraft; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const { run, isPending, error } = useOrgAction();
  const archived = archivedOnApproval(plan.items, draft.items);
  const approve = async () => {
    if (isPending) return;
    const result = await run(() => approvePlan(draft.planId), [...planRefreshKeys(orgId, plan.orgPatientId)]);
    if (result.ok) onClose();
  };
  return (
    <Dialog title={t("facility.g2bCare.approve.title", { version: draft.version })} onClose={onClose} isLocked={isPending} isWide>
      <div className="pc-stack">
        <Notice tone={archived > 0 ? "warning" : "info"}>
          {t("facility.g2bCare.approve.items", { count: draft.items.length })} {archived > 0 ? t("facility.g2bCare.approve.archives", { count: archived }) : t("facility.g2bCare.approve.archivesNone")}
        </Notice>
        <PlanItemLines items={draft.items} />
        {error ? <OrgErrorNotice error={error} /> : null}
      </div>
      <div className="pc-dialog__actions">
        <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
        <Button isLoading={isPending} onClick={() => void approve()}>{t("facility.g2bCare.approve.submit")}</Button>
      </div>
    </Dialog>
  );
}
