import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { archiveCarePlanItem } from "../../../services/facility/care";
import { CARE_LIMITS, type CarePlan, type CarePlanItem } from "../../../types/facilityGaps2";
import { Button } from "../../ui/Button";
import { OrgErrorNotice } from "../../ui/states";
import { Tag } from "../../ui/Tag";

interface CarePlanEditorProps { plan: CarePlan; onEdit: (item: CarePlanItem | null) => void }

/** The care plan of a resident: what is done how often. Buttons only for who may edit it (the server's `can_edit`). */
export function CarePlanEditor({ plan, onEdit }: CarePlanEditorProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const { run, isPending, error } = useOrgAction();
  const active = plan.items.filter((item) => item.isActive);
  const archive = (item: CarePlanItem) => void run(() => archiveCarePlanItem(item.id), [facilityKeys.carePlan(orgId, plan.orgPatientId), facilityKeys.careDayOf(orgId)]);
  return (
    <div className="pc-g2-section">
      {plan.items.length === 0 ? <p className="pc-caption">{t("facility.dailyCare.plan.empty")}</p> : null}
      <ul className="pc-g2-rows">
        {plan.items.map((item) => (
          <li key={item.id} data-archived={!item.isActive || undefined}>
            <div>
              <p><strong>{item.title}</strong> {item.isActive ? null : <Tag>{t("facility.dailyCare.plan.archived")}</Tag>}</p>
              <p className="pc-caption">
                {[t(`facility.dailyCare.category.${item.category}`), t("facility.dailyCare.plan.times", { count: item.timesPerDay }), item.targetMl !== null ? t("facility.dailyCare.ml", { total: item.targetMl }) : null, item.note].filter(Boolean).join(" · ")}
              </p>
            </div>
            {plan.canEdit && item.isActive ? (
              <div className="pc-actions">
                <Button size="sm" variant="ghost" disabled={isPending} onClick={() => onEdit(item)}>{t("facility.g2.edit")}</Button>
                <Button size="sm" variant="ghost" disabled={isPending} onClick={() => archive(item)}>{t("facility.dailyCare.plan.archive")}</Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {error ? <OrgErrorNotice error={error} /> : null}
      {plan.canEdit ? (
        <div className="pc-form__actions">
          <Button size="sm" variant="outline" disabled={active.length >= CARE_LIMITS.activeItems} onClick={() => onEdit(null)}><Plus size={16} aria-hidden="true" />{t("facility.dailyCare.plan.add")}</Button>
        </div>
      ) : null}
    </div>
  );
}
