import { ChevronRight, ClipboardList, LifeBuoy } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import { Chip, IconBox } from "../../../phone/app/widgets";
import "../../../phone/screens/story.css";
import "../../dial/screens/cycleScreens.css";
import { PREGNANCY_NS } from "../ns";
import "./pathScreens.css";

/** The app's six moods in its order; two are picked today. */
const MOODS = ["calm", "happy", "anxious", "low", "irritable", "overwhelmed"] as const;
const PICKED: ReadonlySet<string> = new Set(["anxious", "calm"]);
/** The last four weeks as beads: which days hold an entry (28 days, today last). */
const LOGGED = "1101101110110011101101111011";

/** Symptoms and mood: the four-week weave, today's moods and note, then the mental health rows (mood questions, support). */
export default function MoodScreen() {
  const { t } = useTranslation(PREGNANCY_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.mood.title")} />
      <div className="a-card t-line c-gap">
        <span className="p-meta"><span className="app__strong">{t("screen.mood.weave")}</span><span className="app__caption">{t("screen.mood.weaveCount")}</span></span>
        <span className="p-weave">{[...LOGGED].map((day, index) => <span key={index} className={day === "1" ? "p-bead p-bead--on" : "p-bead"} />)}</span>
      </div>
      <div className="a-card t-line c-gap">
        <span className="app__strong">{t("screen.mood.today")}</span>
        <span className="c-chips">{MOODS.map((mood) => <Chip key={mood} tone={PICKED.has(mood) ? "soft" : "sunk"}>{t(`screen.mood.moods.${mood}`)}</Chip>)}</span>
        <span className="app__caption">{t("screen.mood.noteLabel")}</span>
        <span className="p-field">{t("screen.mood.note")}</span>
      </div>
      <p className="t-section c-pad">{t("screen.mood.mental")}</p>
      <div className="a-card">
        {([["check", ClipboardList], ["support", LifeBuoy]] as const).map(([key, icon]) => (
          <div key={key} className="t-rowline">
            <IconBox icon={icon} />
            <span className="app__grow t-line"><span className="app__strong">{t(`screen.mood.${key}`)}</span><span className="app__caption">{t(`screen.mood.${key}Sub`)}</span></span>
            <ChevronRight className="p-chev" />
          </div>
        ))}
      </div>
    </AppShell>
  );
}
