import { Phone, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import "../../../phone/screens/story.css";
import "../../dial/screens/cycleScreens.css";
import { PREGNANCY_NS } from "../ns";
import "./pathScreens.css";

/** The first of the app's fourteen signs, in its order; the list goes on below the fold. */
const SIGNS = [["bleeding", true], ["fluid", true], ["headache", false], ["movement", false], ["pain", false]] as const;

/** Danger signs: a fixed list with the call actions always in reach. */
export default function DangerScreen() {
  const { t } = useTranslation(PREGNANCY_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.danger.title")} />
      <span className="app__caption c-pad">{t("screen.danger.intro")}</span>
      <div className="a-card">
        {SIGNS.map(([key, hasNote]) => (
          <div key={key} className="t-rowline p-sign">
            <TriangleAlert />
            <span className="app__grow t-line"><span className="app__strong">{t(`screen.danger.signs.${key}`)}</span>{hasNote ? <span className="app__caption">{t(`screen.danger.notes.${key}`)}</span> : null}</span>
          </div>
        ))}
      </div>
      <div className="a-btn a-btn--emergency"><Phone />{t("screen.danger.callEmergency")}</div>
      <div className="p-pair">
        <div className="a-btn a-btn--soft">{t("screen.danger.callDoctor")}</div>
        <div className="a-btn a-btn--soft">{t("screen.danger.sos")}</div>
      </div>
      <span className="app__caption c-pad">{t("screen.danger.source")}</span>
    </AppShell>
  );
}
