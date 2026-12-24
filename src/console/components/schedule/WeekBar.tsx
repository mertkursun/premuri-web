import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { DayLabels } from "../../lib/schedule/labels";
import { addDays } from "../../lib/format";
import { WEEK_DAYS } from "../../lib/schedule/week";
import { Button } from "../ui/Button";

/** ‹ › week and a way back to the current one. */
export function WeekBar({ monday, currentMonday, labels, onWeek }: { monday: string; currentMonday: string; labels: DayLabels; onWeek: (monday: string) => void }) {
  const { t } = useTranslation("console");
  return (
    <div className="pc-actions">
      <button type="button" className="pc-icon-btn" aria-label={t("schedule.prev")} onClick={() => onWeek(addDays(monday, -WEEK_DAYS))}>
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <button type="button" className="pc-icon-btn" aria-label={t("schedule.next")} onClick={() => onWeek(addDays(monday, WEEK_DAYS))}>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
      <h2 className="pc-subtitle pc-num" aria-live="polite">{labels.range(monday, addDays(monday, WEEK_DAYS - 1))}</h2>
      {monday === currentMonday ? null : <Button variant="soft" size="sm" onClick={() => onWeek(currentMonday)}>{t("schedule.thisWeek")}</Button>}
    </div>
  );
}
