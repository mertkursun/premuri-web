import { Bell, Clock, User } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../app/kit";
import "./screens.css";
import "./story.css";

const STEPS = [{ key: "self", icon: User }, { key: "first", icon: Bell }, { key: "next", icon: Bell }] as const;

/**
 * "İyiyim" settings in the personal space: the feature switch, then "Unutursam haber ver" with its deadline and the preview of what
 * happens after it (the app's PersonalCheckInSettings, EscalationForm and LadderPreview).
 */
export default function CheckinSoloScreen() {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="personal">
      <StackHeader title={t("checkinSolo.title")} />
      <div className="a-card">
        <div className="t-rowline">
          <span className="app__grow t-line"><span className="app__strong">{t("checkinSolo.use")}</span><span className="app__caption">{t("checkinSolo.useBody")}</span></span>
          <span className="t-toggle" />
        </div>
      </div>
      <span className="app__caption t-caps">{t("checkinSolo.ladder")}</span>
      <span className="t-note"><Clock />{t("checkinSolo.reminder")}</span>
      <div className="a-card">
        <div className="t-rowline"><span className="app__grow app__strong">{t("checkinSolo.enabled")}</span><span className="t-toggle" /></div>
        <div className="t-rowline"><span className="app__grow t-line">{t("checkinSolo.deadline")}</span><span className="t-value">{t("checkinSolo.deadlineValue")}</span></div>
      </div>
      <div className="a-card t-ladder">
        <span className="app__strong">{t("checkinSolo.preview")}</span>
        {STEPS.map(({ key, icon: Icon }) => (
          <div key={key} className="t-ladder__row">
            <span className="t-ladder__when">{t(`checkinSolo.${key}When`)}</span>
            <Icon />
            <span className="t-line">{t(`checkinSolo.${key}`)}</span>
          </div>
        ))}
        <span className="app__caption">{t("checkinSolo.note")}</span>
      </div>
    </AppShell>
  );
}
