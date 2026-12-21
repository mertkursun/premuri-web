import { ClipboardList, LifeBuoy, Phone, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import { Chip, IconBox } from "../../../phone/app/widgets";
import "../../../phone/screens/story.css";
import "../../dial/screens/cycleScreens.css";
import { PREGNANCY_NS } from "../ns";
import "./pathScreens.css";

/** The app's three postpartum tools, in its order and with its icons. */
const TOOLS = [["danger", TriangleAlert], ["mood", ClipboardList], ["support", LifeBuoy]] as const;
/** Weeks drawn as beads, this one (week 5) the current; the mode runs twelve weeks. */
const BEADS = 12;
const THIS_WEEK = 5;

/** After the birth: the week since the birth, the 6-week check-up row, the tools, the emergency bar and the privacy line. */
export default function PostpartumScreen() {
  const { t } = useTranslation(PREGNANCY_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.postpartum.title")} />
      <div className="a-card t-line c-gap">
        <span className="app__heading">{t("screen.postpartum.week")}</span>
        <span className="app__caption">{t("screen.postpartum.days")}</span>
        <span className="p-weave">{Array.from({ length: BEADS }, (_, index) => <span key={index} className={index < THIS_WEEK ? "p-bead p-bead--on" : "p-bead"} />)}</span>
      </div>
      <div className="a-card t-line c-gap">
        <span className="p-meta"><span className="app__strong">{t("screen.postpartum.check")}</span><Chip tone="soft">{t("screen.postpartum.now")}</Chip></span>
        <span className="app__caption">{t("screen.postpartum.window")}</span>
        <span className="app__caption">{t("screen.postpartum.checkBody")}</span>
      </div>
      <div className="c-tiles">
        {TOOLS.map(([key, icon]) => <span key={key} className="c-tile"><IconBox icon={icon} /><span className="app__strong">{t(`screen.postpartum.tools.${key}`)}</span></span>)}
      </div>
      <span className="app__caption c-pad">{t("screen.postpartum.emergencyLead")}</span>
      <div className="a-btn a-btn--emergency"><Phone />{t("screen.postpartum.callEmergency")}</div>
      <span className="app__caption c-pad">{t("screen.postpartum.privacy")}</span>
    </AppShell>
  );
}
