import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import "../../../phone/screens/story.css";
import { DIAL_NS } from "../stops";
import "./cycleScreens.css";

const KINDS = [["started", false], ["soon", true], ["pms", true], ["fertile", false]] as const;

/** Partner sharing: who it goes to, and a switch for each kind of news. Only what is switched on is sent. */
export default function PartnerScreen() {
  const { t } = useTranslation(DIAL_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.partner.title")} />
      <div className="a-card t-line c-gap">
        <span className="app__heading">{t("screen.partner.status")}</span>
        <span className="app__caption">{t("screen.partner.note")}</span>
      </div>
      <p className="t-section">{t("screen.partner.kinds")}</p>
      <div className="a-card">
        {KINDS.map(([key, isOn]) => (
          <div key={key} className="t-rowline">
            <span className="app__grow t-line"><span className="app__strong">{t(`screen.partner.kind.${key}`)}</span><span className="app__caption">{t(`screen.partner.hint.${key}`)}</span></span>
            <span className={isOn ? "t-toggle" : "t-toggle c-off"} />
          </div>
        ))}
      </div>
      <span className="app__caption c-pad">{t("screen.partner.schedule")}</span>
    </AppShell>
  );
}
