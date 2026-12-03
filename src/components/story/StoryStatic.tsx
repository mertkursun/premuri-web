import { useTranslation } from "react-i18next";
import AppPhone from "../phone/AppPhone";
import { STEPS, formatHour } from "./steps";
import "./DayStory.css";

/** Reduced-motion version: the four moments as a plain list, each with its screen at the final state. */
export default function StoryStatic() {
  const { t } = useTranslation("home");
  return (
    <section className="story story--static" id="story" aria-labelledby="story-title">
      <div className="wrap">
        <p className="eyebrow story__eyebrow">{t("story.eyebrow")}</p>
        <h2 id="story-title" className="story__heading">{t("story.title")}</h2>
        <ol className="story__list">
          {STEPS.map((step, i) => (
            <li key={step.id} className="story__item">
              <AppPhone screen={step.screen} label={t(`story.steps.${step.id}.title`)} live />
              <div className="story__itemtext">
                <span className="serif-num story__hour">{formatHour(step.hour)}</span>
                <h3>{t(`story.steps.${step.id}.title`)}</h3>
                <p>{t(`story.steps.${step.id}.body`)}</p>
                {i === 1 || i === 3 ? <span className="story__tag">{t(`story.steps.${step.id}.tag`)}</span> : null}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
