import { CalendarDays, CircleDotDashed, Info, ScanLine, Stethoscope } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import { IconBox } from "../../../phone/app/widgets";
import "../../../phone/screens/story.css";
import "../../dial/screens/cycleScreens.css";
import { PREGNANCY_NS } from "../ns";
import "./pathScreens.css";

/** The app's three ways to date a pregnancy, in its order and with its icons; the first is picked. */
const METHODS = [["lmp", CalendarDays], ["edd", Stethoscope], ["ultrasound", ScanLine]] as const;
const PICKED = "lmp";

/** Setup, dating step: how the week is worked out, the date, and the week and due date it gives. */
export default function DatingScreen() {
  const { t } = useTranslation(PREGNANCY_NS);
  return (
    <AppShell>
      <StackHeader />
      <p className="t-section c-pad">{t("screen.dating.title")}</p>
      {METHODS.map(([method, icon]) => (
        <div key={method} className={method === PICKED ? "a-card c-mode c-mode--on" : "a-card c-mode"}>
          <IconBox icon={icon} />
          <span className="app__grow t-line"><span className="app__strong">{t(`screen.dating.methods.${method}.title`)}</span><span className="app__caption">{t(`screen.dating.methods.${method}.desc`)}</span></span>
          <span className="c-radio" />
        </div>
      ))}
      <div className="t-line c-pad">
        <span className="app__caption">{t("screen.dating.dateLabel")}</span>
        <span className="a-card p-field">{t("screen.dating.date")}</span>
      </div>
      <div className="a-card c-mode">
        <IconBox icon={CircleDotDashed} />
        <span className="app__grow t-line"><span className="app__strong">{t("screen.dating.today")}</span><span className="app__caption">{t("screen.dating.edd")}</span></span>
      </div>
      <span className="t-note c-pad"><Info />{t("screen.dating.storage")}</span>
      <div className="a-btn">{t("screen.dating.continue")}</div>
    </AppShell>
  );
}
