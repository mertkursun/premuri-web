import { Pause, Smartphone, Trash2, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import { IconBox } from "../../../phone/app/widgets";
import "../../../phone/screens/story.css";
import { DIAL_NS } from "../stops";
import "./cycleScreens.css";

/** The privacy group's two switches, both on (discreet reminders are on by default in the app). */
const SWITCHES = ["discreet", "switcher"] as const;
/** The data group's rows, as in the app (export is left out to fit the frame). */
const DATA: readonly (readonly [key: "close" | "delete", icon: LucideIcon])[] = [["close", Pause], ["delete", Trash2]];

/** Cycle settings, top part: privacy first, then where the data lives (on this device, here) and the data rows. */
export default function CyclePrivacyScreen() {
  const { t } = useTranslation(DIAL_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.privacy.title")} />
      <p className="t-section">{t("screen.privacy.privacy")}</p>
      <div className="a-card">
        {SWITCHES.map((key) => (
          <div key={key} className="t-rowline">
            <span className="app__grow t-line"><span className="app__strong">{t(`screen.privacy.${key}`)}</span><span className="app__caption">{t(`screen.privacy.${key}Hint`)}</span></span>
            <span className="t-toggle" />
          </div>
        ))}
      </div>
      <p className="t-section">{t("screen.privacy.storage")}</p>
      <div className="a-card c-iconrow">
        <div className="t-rowline">
          <IconBox icon={Smartphone} />
          <span className="app__grow t-line"><span className="app__strong">{t("screen.privacy.where")}</span><span className="app__caption">{t("screen.privacy.device")}</span></span>
        </div>
      </div>
      <p className="t-section">{t("screen.privacy.data")}</p>
      <div className="a-card c-iconrow">
        {DATA.map(([key, icon]) => (
          <div key={key} className={key === "delete" ? "t-rowline c-danger" : "t-rowline"}>
            <IconBox icon={icon} />
            <span className="app__grow t-line"><span className="app__strong">{t(`screen.privacy.${key}`)}</span><span className="app__caption">{t(`screen.privacy.${key}Hint`)}</span></span>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
