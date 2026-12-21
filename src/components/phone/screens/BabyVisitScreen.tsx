import { CalendarDays, Check, ChevronRight, ListTodo, MapPin, NotebookPen, Play, Square, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../app/kit";
import { Chip, IconBox } from "../app/widgets";
import "./screens.css";
import "./story.css";
import "./babyScreens.css";

/** Bar heights (0..1) of the recorded waveform; the first ones are drawn as already played. */
const WAVE = [0.35, 0.6, 0.45, 0.8, 0.5, 0.95, 0.4, 0.65, 0.3, 0.75, 0.55, 0.9, 0.35, 0.6, 0.45, 0.7, 0.3, 0.5, 0.8, 0.4, 0.6, 0.3] as const;
const PLAYED = 5;
const BULLETS = ["b1", "b2", "b3"] as const;
/** "Önerilen adımlar": one task and one care note, each opened as a form to check before anything is saved. */
const STEPS: readonly { key: string; icon: LucideIcon }[] = [{ key: "s1", icon: ListTodo }, { key: "s2", icon: NotebookPen }];

/**
 * The baby's check-up in the appointment detail, in two states. Not `live`: the visit is being recorded.
 * `live`: the saved recording, then the summary written from it and the suggested steps (the resting result).
 */
export default function BabyVisitScreen({ live = false }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="care">
      <StackHeader title={t("babyVisit.title")} />
      <div className="a-card t-line">
        <span className="app__row"><span className="app__grow app__heading">{t("babyVisit.name")}</span><Chip tone="soft">{t("babyVisit.category")}</Chip></span>
        <span className="t-sub"><CalendarDays />{t("babyVisit.when")}</span>
        <span className="t-sub"><MapPin />{t("babyVisit.where")}</span>
      </div>
      <div className={live ? "a-panel a-panel--night t-rec is-live" : "a-panel a-panel--night t-rec"}>
        <div className="t-rec__busy">
          <span className="t-rec__dot" />
          <span className="app__grow app__num">{t("babyVisit.timer")}</span>
          <span className="t-rec__stop"><Square />{t("babyVisit.stop")}</span>
        </div>
        <div className="t-rec__saved">
          <div className="app__row">
            <span className="t-rec__play"><Play /></span>
            <span className="t-wave app__grow">{WAVE.map((height, index) => <i key={index} className={index < PLAYED ? "is-played" : undefined} style={{ height: `${height * 100}%` }} />)}</span>
            <span className="app__num">{t("babyVisit.duration")}</span>
          </div>
          <span className="app__caption">{t("babyVisit.audioBy")}</span>
        </div>
      </div>
      <div className={live ? "a-card t-sum is-live" : "a-card t-sum"}>
        <span className="app__heading">{t("babyVisit.summaryTitle")}</span>
        <div className="t-sum__body">
          <span className="app__caption t-sum__empty">{t("babyVisit.empty")}</span>
          <div className="t-sum__creating">
            <span className="app__caption">{t("babyVisit.creating")}</span>
            <span className="t-skel"><i /><i /></span>
          </div>
          <div className="t-sum__list">
            {BULLETS.map((key) => <span key={key} className="t-sum__line"><Check />{t(`babyVisit.${key}`)}</span>)}
            <span className="app__caption">{t("babyVisit.disclaimer")}</span>
          </div>
        </div>
      </div>
      <p className="t-section">{t("babyVisit.steps")}</p>
      <div className="a-card t-steps">
        {STEPS.map(({ key, icon }) => (
          <div key={key} className="t-rowline">
            <IconBox icon={icon} />
            <span className="app__grow t-line"><span className="app__heading">{t(`babyVisit.${key}`)}</span><span className="app__caption">{t(`babyVisit.${key}sub`)}</span></span>
            <ChevronRight className="a-row__chev" />
          </div>
        ))}
      </div>
    </AppShell>
  );
}
