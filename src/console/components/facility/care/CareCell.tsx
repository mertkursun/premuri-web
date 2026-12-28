import { useTranslation } from "react-i18next";
import { careGap } from "../../../lib/facility/careGap";
import { careDone, careShort, isCareCellEmpty, isCareCellShort } from "../../../lib/facility/gaps2";
import type { CareCategory, CareCounts } from "../../../types/facilityGaps2";

/** One category of one resident: done over planned ("2 / 3"), for fluid the millilitres ("900 / 1500 ml"). */
export function CareCell({ category, counts, isPastDay }: { category: CareCategory; counts: CareCounts; isPastDay: boolean }) {
  const { t } = useTranslation("console");
  if (isCareCellEmpty(counts)) return <span className="pc-cell-muted">{t("facility.dailyCare.noPlan")}</span>;
  const short = careShort(counts);
  const gap = careGap(counts);
  const main = category === "fluid" && (counts.targetMl !== null || counts.totalMl !== null)
    ? counts.targetMl !== null ? t("facility.dailyCare.mlOfTarget", { total: counts.totalMl ?? 0, target: counts.targetMl }) : t("facility.dailyCare.ml", { total: counts.totalMl ?? 0 })
    : t("facility.dailyCare.doneOfPlanned", { done: careDone(counts), planned: counts.planned });
  return (
    <span className="pc-g2-cell pc-num" data-short={isCareCellShort(counts, isPastDay) || undefined}>
      <span>{main}</span>
      {short > 0 ? <span className="pc-cell-sub">{t("facility.dailyCare.short", { count: short })}</span> : null}
      {gap > 0 ? <span className="pc-g2b-gap">{t("facility.g2bCare.gap.cell", { count: gap })}</span> : null}
    </span>
  );
}
