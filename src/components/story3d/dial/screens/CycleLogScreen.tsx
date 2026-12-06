import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import { Chip, Segmented } from "../../../phone/app/widgets";
import "../../../phone/screens/story.css";
import { DIAL_NS } from "../stops";
import "./cycleScreens.css";

const FLOWS = ["spotting", "light", "medium", "heavy"] as const;
const SYMPTOMS = [["cramps", true], ["headache", false], ["bloating", false], ["fatigue", true], ["backPain", false]] as const;

/** Day entry of the cycle: flow, symptoms and the user's own tags. */
export default function CycleLogScreen() {
  const { t } = useTranslation(DIAL_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.log.title")} />
      <span className="app__caption c-pad">{t("screen.log.cycleDay")}</span>
      <p className="t-section">{t("screen.log.flow")}</p>
      <Segmented items={FLOWS.map((flow) => t(`screen.log.flows.${flow}`))} active={2} />
      <p className="t-section">{t("screen.log.symptoms")}</p>
      <div className="c-chips">
        {SYMPTOMS.map(([key, isOn]) => <Chip key={key} tone={isOn ? "soft" : "sunk"}>{t(`screen.log.symptom.${key}`)}</Chip>)}
      </div>
      <p className="t-section">{t("screen.log.tags")}</p>
      <div className="c-chips">
        <Chip tone="soft">{t("screen.log.ownTag")}</Chip>
        <Chip tone="sunk" icon={Plus}>{t("screen.log.addTag")}</Chip>
      </div>
      <span className="app__caption c-pad">{t("screen.log.privacy")}</span>
    </AppShell>
  );
}
