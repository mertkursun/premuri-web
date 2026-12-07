import { Pill } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../app/kit";
import { IconBox } from "../app/widgets";
import "./screens.css";
import "./story.css";

/**
 * A medicine of the baby with the minimum interval the family entered, and the sheet that stops an early record: who gave the last
 * dose and how long ago, with the two choices. The app suggests no dose and no interval.
 */
export default function BabyDoseScreen() {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="care">
      <StackHeader title={t("babyDose.title")} />
      <div className="a-card app__row">
        <IconBox icon={Pill} />
        <span className="app__grow t-line"><span className="app__heading">{t("babyDose.med")}</span><span className="app__caption">{t("babyDose.schedule")}</span></span>
      </div>
      <div className="a-card">
        <div className="t-rowline"><span className="app__grow">{t("babyDose.intervalRow")}</span><span className="app__strong">{t("babyDose.intervalValue")}</span></div>
      </div>
      <div className="t-alert is-live">
        <div className="t-alert__card">
          <strong>{t("babyDose.gave")}</strong>
          <span>{t("babyDose.interval")}</span>
          <div className="t-alert__actions"><span>{t("babyDose.cancel")}</span><span>{t("babyDose.proceed")}</span></div>
        </div>
      </div>
    </AppShell>
  );
}
