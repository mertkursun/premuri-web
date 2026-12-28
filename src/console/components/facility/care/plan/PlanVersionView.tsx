import { useTranslation } from "react-i18next";
import { usePlanVersion } from "../../../../hooks/facility/carePlanVersionQueries";
import { useOrgScope } from "../../../../hooks/useOrgScope";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { LoadError, LoadingState } from "../../../ui/states";
import { Tag } from "../../../ui/Tag";
import { PlanItemLines } from "./PlanItemLines";

/** A frozen version, read only: what the plan said when it was approved. */
export function PlanVersionView({ planId, onClose }: { planId: string; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const version = usePlanVersion(orgId, planId);
  const data = version.data;
  return (
    <Dialog title={data ? t("facility.g2bCare.view.title", { version: data.version }) : t("facility.g2bCare.view.loading")} onClose={onClose} isWide>
      {!data ? (
        version.error ? <LoadError error={version.error} onRetry={() => void version.refetch()} /> : <LoadingState />
      ) : (
        <div className="pc-stack">
          <div className="pc-g2b-planhead">
            <p className="pc-caption">
              {[data.approverName ? t("facility.g2bCare.view.approvedBy", { name: data.approverName }) : null, data.approvedAt ? format.date(data.approvedAt) : null, data.creatorName ? t("facility.g2bCare.view.createdBy", { name: data.creatorName }) : null, data.reviewDueOn ? t("facility.g2bCare.plan.reviewOn", { date: format.day(data.reviewDueOn) }) : null].filter(Boolean).join(" · ")}
            </p>
            <Tag tone={data.status === "approved" ? "success" : "neutral"}>{t(`facility.g2bCare.status.${data.status}`)}</Tag>
          </div>
          <PlanItemLines items={data.items} />
        </div>
      )}
      <div className="pc-dialog__actions">
        <Button variant="ghost" onClick={onClose}>{t("common.close")}</Button>
      </div>
    </Dialog>
  );
}
