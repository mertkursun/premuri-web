import { Mic, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, Chip } from "../app/kit";
import "./screens.css";

const BARS = [8, 14, 22, 12, 28, 18, 30, 16, 24, 10, 20, 26, 12, 18, 8];
const POINTS = ["p1", "p2", "p3"] as const;

/** Appointment detail: recording, AI summary and suggested next steps (nothing is added without a tap). */
export default function VisitScreen({ live = true }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  return (
    <AppShell tab="visits">
      <div className="app__title">{t("visit.title")}</div>
      <div className="a-card app__row">
        <span className="a-iconbox"><Mic /></span>
        <div className="app__grow">
          <div className="app__strong">{t("visit.recorded")}</div>
          <div className="app__sub">{t("visit.when")}</div>
        </div>
        <span className="app__num">12:41</span>
      </div>
      <div className="a-panel s-wave">
        {BARS.map((h, i) => (
          <span key={i} className={live ? "s-wave__bar is-live" : "s-wave__bar"} style={{ height: h * 1.4, animationDelay: `${i * 70}ms` }} />
        ))}
      </div>
      <div className="a-card s-ai">
        <div className="app__row">
          <Chip tone="soft"><Sparkles size={11} strokeWidth={2.6} /> {t("visit.ai")}</Chip>
        </div>
        <ul className="s-points">
          {POINTS.map((p, i) => (
            <li key={p} className={live ? "s-point is-live" : "s-point"} style={{ animationDelay: `${0.5 + i * 0.35}s` }}>{t(`visit.${p}`)}</li>
          ))}
        </ul>
        <div className="app__sub">{t("visit.note")}</div>
      </div>
      <div className="a-card s-suggest">
        <div className="app__sub">{t("visit.suggested")}</div>
        <div className="app__strong">{t("visit.task")}</div>
        <div className="app__row s-actions">
          <span className="s-btn s-btn--primary">{t("visit.add")}</span>
          <span className="s-btn">{t("visit.skip")}</span>
        </div>
      </div>
    </AppShell>
  );
}
