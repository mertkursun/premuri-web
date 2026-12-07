import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../app/kit";
import { Chip } from "../app/widgets";
import "./screens.css";
import "./story.css";

const SECTIONS = ["measurements", "fever", "medications", "vaccines"] as const;
const QUESTIONS = ["q1", "q2"] as const;

/** Doctor visit prep: what was recorded since the last check-up, section by section, then the family's own questions and what can be done with them. */
export default function BabyPrepScreen() {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="care">
      <StackHeader title={t("babyPrep.title")} />
      <span className="app__caption">{t("babyPrep.period")}</span>
      <div className="a-card">
        {SECTIONS.map((key) => (
          <div key={key} className="t-rowline"><span className="app__grow t-line"><span className="app__strong">{t(`babyPrep.sections.${key}`)}</span><span className="app__caption">{t(`babyPrep.values.${key}`)}</span></span></div>
        ))}
      </div>
      <p className="t-section">{t("babyPrep.questions")}</p>
      <div className="a-card">
        {QUESTIONS.map((key) => <div key={key} className="t-rowline"><span className="app__grow">{t(`babyPrep.${key}`)}</span></div>)}
      </div>
      <div className="a-btn a-btn--soft">{t("babyPrep.toAppointment")}</div>
      <span className="t-linkrow t-linkrow--split">{t("babyPrep.pdf")}<Chip tone="soft">{t("babyPrep.pro")}</Chip></span>
    </AppShell>
  );
}
