import { useTranslation } from "react-i18next";
import type { PlanVersions } from "../../../../types/facilityG2bCare";
import type { CarePlan } from "../../../../types/facilityGaps2";
import { Button } from "../../../ui/Button";
import { CarePlanEditor } from "../CarePlanEditor";
import { PlanVersionHeader } from "./PlanVersionHeader";
import { PlanVersionList } from "./PlanVersionList";

interface PlanVersionSectionProps { plan: CarePlan; versions: PlanVersions; onDraft: () => void; onApprove: () => void; onView: (planId: string) => void }

/** The plan of a facility that approves plans: the live items read only, the draft, and the earlier versions. */
export function PlanVersionSection({ plan, versions, onDraft, onApprove, onView }: PlanVersionSectionProps) {
  const { t } = useTranslation("console");
  return (
    <div className="pc-stack">
      <PlanVersionHeader versions={versions} />
      <div className="pc-actions">
        <Button size="sm" variant="outline" onClick={onDraft}>{t(versions.draft ? "facility.g2bCare.draft.edit" : "facility.g2bCare.draft.create")}</Button>
        {versions.draft && versions.canApprove ? <Button size="sm" onClick={onApprove}>{t("facility.g2bCare.approve.open")}</Button> : null}
      </div>
      {/* Live items change only through an approved draft: no edit, archive or add button. */}
      <CarePlanEditor plan={{ ...plan, canEdit: false }} onEdit={() => undefined} />
      <h3 className="pc-g2b-subtitle">{t("facility.g2bCare.versions.title")}</h3>
      <PlanVersionList rows={versions.versions} onView={onView} />
    </div>
  );
}
