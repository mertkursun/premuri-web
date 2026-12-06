import { ChevronDown, ChevronLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, RoundButton } from "../app/kit";
import "./screens.css";
import "./story.css";

const STEPS = ["deadline", "contact", "sms"] as const;

/** Missed check-in alerts (admin view): how it works, the switch, the deadline and the waits before each next step. */
export default function CheckinScreen() {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="care">
      <div className="a-head">
        <RoundButton icon={ChevronLeft} />
        <h1 className="a-head__title">{t("checkin.title")}</h1>
      </div>
      <span className="t-lead">{t("checkin.sub")}</span>
      <span className="t-linkrow t-linkrow--split">{t("checkin.how")}<ChevronDown /></span>
      <div className="a-card">
        <div className="t-rowline"><span className="app__grow app__strong">{t("checkin.enabled")}</span><span className="t-toggle" /></div>
      </div>
      <div className="a-card">
        {STEPS.map((key) => (
          <div key={key} className="t-rowline">
            <span className="app__grow t-line">{t(`checkin.${key}`)}</span>
            <span className="t-value">{t(`checkin.${key}Value`)}</span>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
