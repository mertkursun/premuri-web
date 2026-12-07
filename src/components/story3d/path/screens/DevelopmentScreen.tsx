import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import { Chip } from "../../../phone/app/widgets";
import "../../../phone/screens/story.css";
import "../../dial/screens/cycleScreens.css";
import { PREGNANCY_NS } from "../ns";
import "./pathScreens.css";

const WEEKS = [6, 7, 8, 9, 10] as const;
const THIS_WEEK = 8;

/** Weekly development: the strip of weeks, this week's size comparison and note, and where the content comes from. */
export default function DevelopmentScreen() {
  const { t } = useTranslation(PREGNANCY_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.development.title")} />
      <div className="p-weeks">
        {WEEKS.map((week) => <Chip key={week} tone={week === THIS_WEEK ? "soft" : "sunk"}>{week}</Chip>)}
      </div>
      <div className="a-card t-line c-gap">
        <span className="app__caption">{t("screen.development.week")}</span>
        <span className="p-berry" />
        <span className="app__heading">{t("screen.development.size")}</span>
        <span className="app__caption">{t("screen.development.measure")}</span>
        <span>{t("screen.development.text")}</span>
      </div>
      <span className="app__caption c-pad">{t("screen.development.averages")}</span>
      <span className="app__caption c-pad">{t("screen.development.source")}</span>
    </AppShell>
  );
}
