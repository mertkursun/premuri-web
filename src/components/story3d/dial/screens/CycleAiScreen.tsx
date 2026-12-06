import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../../../phone/app/kit";
import { Chip } from "../../../phone/app/widgets";
import "../../../phone/screens/story.css";
import { DIAL_NS } from "../stops";
import "./cycleScreens.css";

const TILES = ["cycle", "period", "range"] as const;
const QUESTIONS = ["q1", "q2"] as const;

/** History and statistics with the AI summary of the last cycle: being prepared first; once `live`, the summary and the questions for the doctor. */
export default function CycleAiScreen({ live = false }: { live?: boolean }) {
  const { t } = useTranslation(DIAL_NS);
  return (
    <AppShell>
      <StackHeader title={t("screen.ai.title")} />
      <div className="c-tiles">
        {TILES.map((key) => (
          <div key={key} className="c-tile"><span className="app__caption">{t(`screen.ai.tiles.${key}`)}</span><span className="app__num c-tile__value">{t(`screen.ai.tiles.${key}Value`)}</span></div>
        ))}
      </div>
      <div className="a-card t-line c-gap">
        <span className="app__row c-between"><span className="app__heading">{t("screen.ai.summaryTitle")}</span><Chip tone="admin">{t("screen.ai.pro")}</Chip></span>
        {live ? <span>{t("screen.ai.summary")}</span> : <><span className="app__caption">{t("screen.ai.preparing")}</span><span className="t-skel c-skel"><i /><i /></span></>}
        <span className="app__caption">{t("screen.ai.notDiagnosis")}</span>
      </div>
      {live ? (
        <div className="a-card">
          <span className="app__heading">{t("screen.ai.questionsTitle")}</span>
          {QUESTIONS.map((key) => <div key={key} className="t-rowline">{t(`screen.ai.${key}`)}</div>)}
          <span className="t-linkrow">{t("screen.ai.addToVisit")}</span>
        </div>
      ) : null}
    </AppShell>
  );
}
