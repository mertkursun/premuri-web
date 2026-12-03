import { Check, CircleCheck, MapPin, Pencil, Play, Plus, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../app/kit";
import { Chip, IconBox } from "../app/widgets";
import "./screens.css";

const BARS = [8, 14, 22, 12, 28, 18, 30, 16, 24, 10, 20, 26, 12, 18, 8, 22, 14, 10];
const POINTS = ["p1", "p2", "p3"] as const;

/** Appointment detail: visit recording, AI summary and the suggested next step (nothing is added without a tap). */
export default function VisitScreen({ live = true }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  return (
    <AppShell>
      <StackHeader title={t("visit.pageTitle")} trailing={Pencil} />
      <div className="s-side">
        <h2 className="s-sosdisplay" style={{ textAlign: "start" }}>{t("visit.title")}</h2>
        <span className="app__caption" style={{ fontSize: "calc(var(--u) * 17)" }}>{t("visit.when")}</span>
      </div>
      <div className="a-card s-place app__row">
        <MapPin />
        <span className="app__strong">{t("visit.place")}</span>
      </div>
      <div className="a-panel a-panel--night s-rec">
        <div className="app__row">
          <span className="s-playbtn"><Play /></span>
          <div className="s-wave">
            {BARS.map((h, i) => (
              <span key={i} className={live ? "s-wave__bar is-live" : "s-wave__bar"} style={{ height: `calc(var(--u) * ${h})`, animationDelay: `${i * 70}ms` }} />
            ))}
          </div>
          <span className="app__num" style={{ fontSize: "calc(var(--u) * 17)" }}>12:41</span>
        </div>
        <span className="app__caption">{t("visit.audio")}</span>
      </div>
      <div className="a-card s-ai">
        <div className="app__row" style={{ justifyContent: "space-between" }}>
          <span className="app__heading">{t("visit.summaryTitle")}</span>
          <Chip tone="soft">{t("visit.ai")}</Chip>
        </div>
        <ul className="s-points">
          {POINTS.map((p, i) => (
            <li key={p} className={live ? "s-point is-live" : "s-point"} style={{ animationDelay: `${0.5 + i * 0.35}s` }}>
              <Check />{t(`visit.${p}`)}
            </li>
          ))}
        </ul>
        <span className="app__caption">{t("visit.note")}</span>
      </div>
      <div className="s-suggest">
        <div className="app__row">
          <span className="app__heading app__grow">{t("visit.suggested")}</span>
          <Chip tone="soft" icon={Sparkles}>{t("visit.aiBadge")}</Chip>
        </div>
        <span className="app__caption">{t("visit.hint")}</span>
        <div className="s-tile s-sugg">
          <div className="app__row" style={{ alignItems: "flex-start" }}>
            <IconBox icon={CircleCheck} />
            <div className="app__grow s-side">
              <span className="app__caption">{t("visit.kind")}</span>
              <span className="app__strong">{t("visit.task")}</span>
            </div>
          </div>
          <div className="app__row" style={{ justifyContent: "flex-end", gap: "calc(var(--u) * 16)" }}>
            <span className="app__caption" style={{ fontSize: "calc(var(--u) * 16)" }}>{t("visit.skip")}</span>
            <span className="a-btn a-btn--soft s-addbtn"><Plus />{t("visit.add")}</span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
