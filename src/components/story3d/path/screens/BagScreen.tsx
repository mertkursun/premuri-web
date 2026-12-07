import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import { Chip } from "../../../phone/app/widgets";
import "../../../phone/screens/story.css";
import "../../dial/screens/cycleScreens.css";
import { PREGNANCY_NS } from "../ns";
import "./pathScreens.css";

/** Sections of the list with the rows shown here: item key, whether it is packed, whether the user added it. */
const SECTIONS = [
  ["mother", [["nightgown", true, false], ["pads", true, false], ["charger", false, false], ["own", true, true]]],
  ["baby", [["bodysuits", true, false], ["diapers", false, false]]],
  ["documents", [["idCard", true, false]]],
] as const;
/** Share of the list that is packed (12 of 38). */
const PACKED = 12 / 38;

/** Hospital bag: how much is packed, then the ready-made list by section with the user's own items among them. */
export default function BagScreen() {
  const { t } = useTranslation(PREGNANCY_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.bag.title")} />
      <div className="a-card t-line c-gap">
        <span className="app__heading">{t("screen.bag.progress")}</span>
        <span className="p-bar"><span style={{ width: `${PACKED * 100}%` }} /></span>
        <span className="app__caption">{t("screen.bag.hint")}</span>
      </div>
      {SECTIONS.map(([section, items]) => (
        <div key={section} className="t-line c-skel c-gap">
          <div className="p-head"><span className="app__strong">{t(`screen.bag.sections.${section}`)}</span><span className="app__caption">{t(`screen.bag.counts.${section}`)}</span></div>
          <div className="a-card">
            {items.map(([key, isPacked, isOwn]) => (
              <div key={key} className="t-rowline p-item">
                <span className={isPacked ? "p-box p-box--on" : "p-box"}>{isPacked ? <Check /> : null}</span>
                <span className="app__grow">{t(`screen.bag.items.${key}`)}</span>
                {isOwn ? <Chip tone="sunk">{t("screen.bag.own")}</Chip> : null}
              </div>
            ))}
          </div>
        </div>
      ))}
    </AppShell>
  );
}
