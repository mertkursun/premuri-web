import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import PhoneFrame from "../phone/PhoneFrame";
import { SCREENS } from "../phone/registry";
import SkyLayer from "../ui/SkyLayer";
import Dial from "./Dial";
import StoryStatic from "./StoryStatic";
import { STEPS, formatHour, stepFor } from "./steps";
import "./DayStory.css";

const HOUR_STOPS = [0, 0.06, 0.3, 0.56, 0.8, 1];
const HOUR_VALUES = [5, 8, 13, 19, 23.67, 23.67];
const SKY_STOPS = [0, 0.3, 0.6, 0.85];
const SKY_COLORS = ["#eef1ff", "#c9d6ff", "#463a8c", "#080b1a"];

function HourReadout({ hour }: { hour: MotionValue<number> }) {
  const ref = useRef<HTMLSpanElement>(null);
  useMotionValueEvent(hour, "change", (h) => {
    if (ref.current) ref.current.textContent = formatHour(h);
  });
  return <span ref={ref} className="serif-num story__hour num">{formatHour(hour.get())}</span>;
}

/** Pinned 420vh story: scroll winds the dial through one day, the phone follows, the sky darkens. */
export default function DayStory() {
  const { t } = useTranslation("home");
  const isReduced = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const hour = useTransform(scrollYProgress, HOUR_STOPS, HOUR_VALUES);
  const sky = useTransform(scrollYProgress, SKY_STOPS, SKY_COLORS);
  useMotionValueEvent(scrollYProgress, "change", (p) => setStep(stepFor(p)));

  if (isReduced) return <StoryStatic />;
  const current = STEPS[step];
  return (
    <section ref={ref} className="story" id="story" aria-labelledby="story-title">
      <div className="story__sticky">
        <motion.div className="story__sky" style={{ backgroundColor: sky }} />
        <SkyLayer progress={scrollYProgress} />
        <h2 id="story-title" className="visually-hidden">{t("story.title")}</h2>
        <div className="story__stage">
          <div className="story__center">
            <Dial hour={hour} />
            <div className="story__phone">
              <PhoneFrame label={t(`story.steps.${current.id}.title`)}>
                {STEPS.map((s, i) => {
                  const Screen = SCREENS[s.screen];
                  return (
                    <div key={s.id} className={i === step ? "story__screen is-on" : "story__screen"}>
                      <Screen live={i === step} />
                    </div>
                  );
                })}
              </PhoneFrame>
            </div>
          </div>
          <div className="story__card" aria-live="polite">
            <p className="eyebrow story__eyebrow">{t("story.eyebrow")}</p>
            <div className="story__cardtop">
              <HourReadout hour={hour} />
              <span className="story__count num">{step + 1} / {STEPS.length}</span>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
              >
                <h3 className="story__steptitle">{t(`story.steps.${current.id}.title`)}</h3>
                <p>{t(`story.steps.${current.id}.body`)}</p>
                {step === 1 || step === 3 ? <span className="story__tag">{t(`story.steps.${current.id}.tag`)}</span> : null}
              </motion.div>
            </AnimatePresence>
          </div>
          <ol className="story__log" aria-label={t("story.logLabel")}>
            {STEPS.map((s, i) => (
              <li key={s.id} className={i <= step ? "is-on" : undefined}>
                <span className="serif-num">{t(`story.steps.${s.id}.logTime`)}</span>
                <span>{t(`story.steps.${s.id}.log`)}</span>
              </li>
            ))}
          </ol>
        </div>
        <p className="story__sample">{t("story.sample")}</p>
      </div>
    </section>
  );
}
