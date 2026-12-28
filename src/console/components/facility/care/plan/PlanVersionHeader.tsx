import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../../hooks/useOrgScope";
import type { PlanVersions } from "../../../../types/facilityG2bCare";
import { Tag } from "../../../ui/Tag";

/** Which version is in force, who approved it and when; the draft waiting for approval, if there is one. */
export function PlanVersionHeader({ versions }: { versions: PlanVersions }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const inForce = versions.versions.find((row) => row.status === "approved") ?? null;
  const reviewDueOn = inForce?.reviewDueOn ?? null;
  return (
    <div className="pc-g2b-planhead">
      <div>
        <p>
          <strong>{inForce ? t("facility.g2bCare.plan.inForce", { version: inForce.version }) : t("facility.g2bCare.plan.noneApproved")}</strong>
        </p>
        {inForce ? (
          <p className="pc-caption">
            {[inForce.approverName ?? t("facility.meds.unknownPerson"), inForce.approvedAt ? format.date(inForce.approvedAt) : null, reviewDueOn ? t("facility.g2bCare.plan.reviewOn", { date: format.day(reviewDueOn) }) : null].filter(Boolean).join(" · ")}
          </p>
        ) : null}
      </div>
      {versions.draft ? <Tag tone="warning">{t("facility.g2bCare.plan.draftWaiting", { version: versions.draft.version })}</Tag> : null}
    </div>
  );
}
