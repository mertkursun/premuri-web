import { useTranslation } from "react-i18next";
import type { PlanItem } from "../../../../types/facilityG2bCare";

/** The items of a version or of a draft, read only. */
export function PlanItemLines({ items }: { items: readonly PlanItem[] }) {
  const { t } = useTranslation("console");
  if (items.length === 0) return <p className="pc-caption">{t("facility.g2bCare.plan.noItems")}</p>;
  return (
    <ul className="pc-g2-rows">
      {items.map((item, index) => (
        <li key={item.itemId ?? `new-${index}`}>
          <div>
            <p><strong>{item.title}</strong></p>
            <p className="pc-caption">
              {[t(`facility.dailyCare.category.${item.category}`), t("facility.dailyCare.plan.times", { count: item.timesPerDay }), item.targetMl !== null ? t("facility.dailyCare.ml", { total: item.targetMl }) : null, item.note].filter(Boolean).join(" · ")}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
