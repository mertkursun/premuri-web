import { Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, Chip } from "../app/kit";
import "./screens.css";

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const PREDICTED = new Set([12, 13, 14, 15, 16]);
const TODAY = 3;
/** December 2026 starts on a Tuesday: one empty cell in a Monday-first grid. */
const LEADING_BLANKS = 1;
const WEEKDAYS = ["w1", "w2", "w3", "w4", "w5", "w6", "w7"] as const;

/** Cycle dashboard: status hero and month grid. Predictions are always marked as estimates. */
export default function CycleScreen({ live = true }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  return (
    <AppShell tab="profile">
      <div className="app__row">
        <div className="app__title app__grow">{t("cycle.title")}</div>
        <Chip tone="soft"><Lock size={11} strokeWidth={2.6} /> {t("cycle.discreet")}</Chip>
      </div>
      <div className="a-panel s-hero">
        <div className="s-hero__title">{t("cycle.until")}</div>
        <div className="s-hero__sub">{t("cycle.range")}</div>
      </div>
      <div className="a-card">
        <div className="app__strong s-month">{t("cycle.month")}</div>
        <div className="s-grid">
          {WEEKDAYS.map((w) => <span key={w} className="s-grid__wd">{t(`cycle.${w}`)}</span>)}
          {Array.from({ length: LEADING_BLANKS }, (_, i) => <span key={`b${i}`} />)}
          {DAYS.map((day) => {
            const cls = ["s-day", PREDICTED.has(day) ? "s-day--pred" : "", day === TODAY ? "s-day--today" : "", live ? "is-live" : ""].join(" ");
            return <span key={day} className={cls} style={{ animationDelay: `${day * 18}ms` }}>{day}</span>;
          })}
        </div>
        <div className="s-legend">
          <span className="s-legend__item"><i className="s-day s-day--pred s-legend__sw" /> {t("cycle.predicted")}</span>
          <span className="s-legend__item"><i className="s-day s-day--today s-legend__sw" /> {t("cycle.today")}</span>
        </div>
      </div>
      <div className="app__sub">{t("cycle.note")}</div>
    </AppShell>
  );
}
