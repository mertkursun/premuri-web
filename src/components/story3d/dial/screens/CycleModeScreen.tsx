import { Activity, CalendarRange, CalendarSearch, Info, ShieldCheck, Sprout } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import { IconBox } from "../../../phone/app/widgets";
import "../../../phone/screens/story.css";
import { DIAL_NS } from "../stops";
import "./cycleScreens.css";

/** The app's five tracking modes, in its order, with its icons. */
const MODES = [["track", CalendarRange], ["ttc", CalendarSearch], ["contraception", ShieldCheck], ["postpartum", Sprout], ["perimenopause", Activity]] as const;
const PICKED = "ttc";

/** Tracking mode: one radio card per mode, each saying in a sentence what it changes on screen. */
export default function CycleModeScreen() {
  const { t } = useTranslation(DIAL_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.mode.title")} />
      <span className="app__caption c-pad">{t("screen.mode.hint")}</span>
      {MODES.map(([mode, icon]) => (
        <div key={mode} className={mode === PICKED ? "a-card c-mode c-mode--on" : "a-card c-mode"}>
          <IconBox icon={icon} />
          <span className="app__grow t-line"><span className="app__strong">{t(`screen.mode.modes.${mode}.title`)}</span><span className="app__caption">{t(`screen.mode.modes.${mode}.desc`)}</span></span>
          <span className="c-radio" />
        </div>
      ))}
      <span className="t-note c-pad"><Info />{t("screen.mode.changeNote")}</span>
    </AppShell>
  );
}
