import { useTranslation } from "react-i18next";
import { ArrowRight } from "lucide-react";
import { Link } from "../../router/Link";
import AppPhone from "../phone/AppPhone";
import StoreBadge from "../ui/StoreBadge";
import FeaturePills, { type StopFeature } from "./FeaturePills";
import type { SpecStop } from "./storyConfig";

interface StopPanelProps {
  stop: Pick<SpecStop, "id" | "screen">;
  /** i18n namespace holding `stops.<id>.*`, `features`, `note` and `sample`. */
  ns?: string;
  /** Small label above the kicker (the personal story marks its AI stops with it). */
  tag?: string;
  /** Whether the panel is the one currently shown (the static page shows all of them). */
  isOn: boolean;
  /** Whether the phone screen plays its result state; defaults to `isOn`. The scroll story holds it back until the scene reaches that moment. */
  isLive?: boolean;
  /** An ending before the last stop: shows the store badge and the notes too. */
  isEnding?: boolean;
  /** Route the panel links on to (label: `stops.<id>.link`). */
  link?: string;
  /** False for a panel far from the one shown: its phone screen (the heavy part) is left out until the story gets near it. */
  isNear?: boolean;
}

/** One stop as real HTML: time-of-day kicker, headline, one sentence, the features involved and a small phone. */
export default function StopPanel({ stop, isOn, isLive = isOn, ns = "story3d", tag, isEnding = false, link, isNear = true }: StopPanelProps) {
  const { t } = useTranslation(ns);
  const base = `stops.${stop.id}`;
  const features = t(`${base}.features`, { returnObjects: true, defaultValue: [] }) as StopFeature[];
  /* Small print under the stop, each line starting with "*" (e.g. "the summary may contain errors"). */
  const notes = t(`${base}.notes`, { returnObjects: true, defaultValue: [] }) as string[];
  const isClosing = stop.id === "closing";
  /* Which plan the stop's feature needs, where it is plan-bound. */
  const plan = t(`${base}.plan`, { defaultValue: "" });
  /* Stories on health topics say on every AI stop that it is information, not advice (one line; the full note is in the ending). */
  const aiNote = tag ? t("noteShort", { defaultValue: "" }) : "";
  return (
    <div className={isClosing ? "s3d__panel s3d__panel--closing" : "s3d__panel"} data-on={isOn}>
      <div className="s3d__text">
        <p className="eyebrow s3d__kicker">{t(`${base}.kicker`)}{tag ? <span className="s3d__tag">{tag}</span> : null}</p>
        <h2 id={`s3d-${stop.id}`} className="s3d__title">{t(`${base}.title`)}</h2>
        <p className="s3d__body">{t(`${base}.body`)}</p>
        {Array.isArray(features) && features.length > 0 ? <FeaturePills features={features} label={t("features")} /> : null}
        {plan ? <p className="s3d__plan">{plan}</p> : null}
        {aiNote ? <p className="s3d__ainote">{aiNote}</p> : null}
        {Array.isArray(notes) ? notes.map((note) => <p key={note} className="s3d__footnote">* {note}</p>) : null}
        {link ? <Link to={link} className="s3d__link">{t(`${base}.link`)}<ArrowRight size={16} aria-hidden="true" /></Link> : null}
        {isClosing || isEnding ? (
          <div className="s3d__cta">
            <StoreBadge tone="light" place="story_stop" />
            <p className="s3d__note">{t("note")}</p>
            {isClosing ? <p className="s3d__note">{t("sample")}</p> : null}
          </div>
        ) : null}
      </div>
      {isNear ? <AppPhone className="s3d__phone" screen={stop.screen} label={t(`${base}.phone`)} live={isLive} /> : null}
    </div>
  );
}
