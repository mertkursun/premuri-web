import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import { percentOf } from "../../lib/loadModel";
import type { LoadSettings } from "../../types/load";
import { Button } from "../ui/Button";

/** The thresholds in one sentence, what they are counted from, and what this screen is not. */
export function ThresholdCard({ settings, hasShifts, onEdit }: { settings: LoadSettings; hasShifts: boolean; onEdit: () => void }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const n = format.number;
  return (
    <section className="pc-card pc-block" aria-labelledby="load-thresholds-title">
      <div className="pc-block__head">
        <h2 className="pc-subtitle" id="load-thresholds-title">{t("load.thresholds.card")}</h2>
        <Button variant="outline" size="sm" onClick={onEdit}>{t("load.thresholds.edit")}</Button>
      </div>
      <p className="pc-caption pc-num pc-measure">
        {t("load.thresholds.summary", {
          hoursHigh: n(settings.weeklyHoursHigh), hoursOver: n(settings.weeklyHoursOver), patientsHigh: n(settings.patientsHigh), patientsOver: n(settings.patientsOver),
          night: n(percentOf(settings.nightRatioHigh)), rest: n(settings.minRestHours), nightFrom: settings.nightFrom, nightTo: settings.nightTo,
        })}
      </p>
      {hasShifts ? null : <p className="pc-caption pc-measure">{t("load.noShifts")}</p>}
      <p className="pc-caption pc-measure">{t("load.notRating")}</p>
    </section>
  );
}
