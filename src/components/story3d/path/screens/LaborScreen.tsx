import { MapPin, Phone } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, Avatar, StackHeader } from "../../../phone/app/kit";
import "../../../phone/screens/story.css";
import "../../dial/screens/cycleScreens.css";
import { PREGNANCY_NS } from "../ns";
import "./pathScreens.css";

const PEOPLE = ["p1", "p2", "p3"] as const;

/** "Labor has started": who is told and what the message says, sent by holding the button; once `live`, the news has gone and the hospital is one tap away. */
export default function LaborScreen({ live = false }: { live?: boolean }) {
  const { t } = useTranslation(PREGNANCY_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.labor.title")} />
      {live ? null : <p className="t-section">{t("screen.labor.question")}</p>}
      <div className="a-card t-line c-gap">
        <span className="app__caption">{t("screen.labor.to")}</span>
        {PEOPLE.map((key, index) => (
          <span key={key} className="p-person"><Avatar name={t(`screen.labor.people.${key}`)} slot={index + 1} /><span className="app__strong">{t(`screen.labor.people.${key}`)}</span></span>
        ))}
        <span className="app__caption">{t("screen.labor.message")}</span>
        <span>{t("screen.labor.messageText")}</span>
        <span className="app__strong">{t("screen.labor.hospital")}</span>
        <span className="app__caption">{t("screen.labor.hospitalNote")}</span>
      </div>
      {live ? (
        <>
          <div className="a-btn"><Phone />{t("screen.labor.callHospital")}</div>
          <div className="a-btn a-btn--soft"><MapPin />{t("screen.labor.directions")}</div>
          <span className="app__caption c-pad">{t("screen.labor.closeLater")}</span>
        </>
      ) : (
        <>
          <span className="app__caption c-pad">{t("screen.labor.notEnding")}</span>
          <div className="a-btn a-btn--glow">{t("screen.labor.hold")}</div>
          <span className="app__caption c-pad">{t("screen.labor.holdHint")}</span>
        </>
      )}
    </AppShell>
  );
}
