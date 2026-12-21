import { CalendarDays, Check, ChevronRight, MapPin, Play, Square } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader, type Space } from "../app/kit";
import { Chip, IconBox } from "../app/widgets";
import "./screens.css";
import "./story.css";

/** Bar heights (0..1) of the recorded waveform; the first ones are drawn as already played. */
const WAVE = [0.3, 0.55, 0.8, 0.45, 0.65, 1, 0.5, 0.35, 0.7, 0.9, 0.4, 0.6, 0.85, 0.3, 0.5, 0.75, 0.45, 0.25, 0.6, 0.4, 0.7, 0.35] as const;
const PLAYED = 7;
const BULLETS = ["b1", "b2", "b3"] as const;

/**
 * Appointment detail in two states. Not `live`: the visit is being recorded (red dot, timer, "Stop").
 * `live`: the saved recording with its waveform, then the summary written from it (the resting result).
 */
interface VisitScreenProps {
  live?: boolean;
  space?: Space;
  /** i18n key (in `screens`) of the line under the recording: who recorded it. */
  recorderKey?: string;
}

export default function VisitScreen({ live = false, space = "care", recorderKey = "visit.audioBy" }: VisitScreenProps) {
  const { t } = useTranslation("screens");
  return (
    <AppShell space={space}>
      <StackHeader title={t("visit.title")} />
      <div className="a-card t-line">
        <span className="app__row"><span className="app__grow app__heading">{t("visit.name")}</span><Chip tone="soft">{t("visit.category")}</Chip></span>
        <span className="t-sub"><CalendarDays />{t("visit.when")}</span>
        <span className="t-sub"><MapPin />{t("visit.where")}</span>
      </div>
      <div className={live ? "a-panel a-panel--night t-rec is-live" : "a-panel a-panel--night t-rec"}>
        <div className="t-rec__busy">
          <span className="t-rec__dot" />
          <span className="app__grow app__num">{t("visit.timer")}</span>
          <span className="t-rec__stop"><Square />{t("visit.stop")}</span>
        </div>
        <div className="t-rec__saved">
          <div className="app__row">
            <span className="t-rec__play"><Play /></span>
            <span className="t-wave app__grow">{WAVE.map((height, index) => <i key={index} className={index < PLAYED ? "is-played" : undefined} style={{ height: `${height * 100}%` }} />)}</span>
            <span className="app__num">{t("visit.duration")}</span>
          </div>
          <span className="app__caption">{t(recorderKey)}</span>
        </div>
      </div>
      <div className={live ? "a-card t-sum is-live" : "a-card t-sum"}>
        <span className="app__heading">{t("visit.summaryTitle")}</span>
        <div className="t-sum__body">
          <span className="app__caption t-sum__empty">{t("visit.empty")}</span>
          <div className="t-sum__creating">
            <span className="app__caption">{t("visit.creating")}</span>
            <span className="t-skel"><i /><i /></span>
          </div>
          <div className="t-sum__list">
            {BULLETS.map((key) => <span key={key} className="t-sum__line"><Check />{t(`visit.${key}`)}</span>)}
            <span className="app__caption">{t("visit.disclaimer")}</span>
          </div>
        </div>
      </div>
      <p className="t-section">{t("visit.steps")}</p>
      <div className="a-card app__row">
        <IconBox icon={CalendarDays} />
        <span className="app__grow t-line"><span className="app__heading">{t("visit.step1")}</span><span className="app__caption">{t("visit.step1sub")}</span></span>
        <ChevronRight className="a-row__chev" />
      </div>
    </AppShell>
  );
}
