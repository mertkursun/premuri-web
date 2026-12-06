import { motion, useScroll, useTransform } from "motion/react";
import { useTranslation } from "react-i18next";
import StoreBadge from "../ui/StoreBadge";
import Legend from "./Legend";

/** The opening: headline straight on the sky (no card), one sentence, the store badge, then the thread legend and a scroll cue. */
/** While it is visible the text stays put instead of scrolling away: it follows the page for at most this many pixels. */
const PIN_LIMIT_PX = 420;

interface HeroProps {
  isOn: boolean;
  /** Scroll version: shows the scroll cue and pins the text until the first stop's panel takes over. */
  isPinned: boolean;
  /** i18n namespace holding `intro.*` and `legend.thread`. */
  ns?: string;
}

export default function Hero({ isOn, isPinned, ns = "story3d" }: HeroProps) {
  const { t } = useTranslation(ns);
  const { scrollY } = useScroll();
  const pin = useTransform(scrollY, (value) => (isPinned ? Math.min(value, PIN_LIMIT_PX) : 0));
  return (
    <motion.div className="s3d__hero" data-on={isOn} style={{ y: pin }}>
      <div className="s3d__herotext">
        <p className="eyebrow s3d__herokicker">{t("intro.kicker")}</p>
        <h1 className="s3d__headline">{t("intro.title")}</h1>
        <p className="s3d__sub">{t("intro.lead")}</p>
        <StoreBadge tone="dark" />
      </div>
      <div className="s3d__herofoot">
        <Legend ns={ns} />
        {isPinned ? <p className="s3d__hint" aria-hidden="true">{t("intro.hint")}<span className="s3d__hintline" /></p> : null}
      </div>
    </motion.div>
  );
}
