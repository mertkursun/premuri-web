import { Check, Minus } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Formatter } from "../../lib/format";
import type { GroupCheckinDay } from "../../types/org";

/** Seven days of "I'm okay", oldest first; each day says its state in words for screen readers. */
export function CheckinStrip({ days, format }: { days: readonly GroupCheckinDay[]; format: Formatter }) {
  const { t } = useTranslation("console");
  return (
    <section className="pc-card pc-block pc-col-4" aria-labelledby="checkins-title">
      <h2 className="pc-subtitle" id="checkins-title">{t("detail.checkins")}</h2>
      <ol className="pc-days">
        {days.map((day) => (
          <li key={day.date} data-done={day.checkedInAt !== null || undefined}>
            <span className="pc-days__mark" aria-hidden="true">{day.checkedInAt ? <Check size={16} /> : <Minus size={16} />}</span>
            <span aria-hidden="true">{format.weekday(day.date)}</span>
            <span className="pc-sr">
              {day.checkedInAt ? t("detail.dayDone", { day: format.day(day.date), time: format.time(day.checkedInAt) }) : t("detail.dayMissing", { day: format.day(day.date) })}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
