import { motion, useReducedMotion } from "motion/react";
import { useTranslation } from "react-i18next";
import AppPhone from "../phone/AppPhone";
import BrandRing from "../ui/BrandRing";
import StoreBadge from "../ui/StoreBadge";
import "./Hero.css";

const LINE_DELAY = 0.15;

/** Day sky: one orchestrated load. Arcs draw, the phone rises into the ring, the text follows. */
export default function Hero() {
  const { t } = useTranslation("home");
  const isReduced = useReducedMotion();
  const rise = (delay: number) =>
    isReduced
      ? {}
      : { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8, delay, ease: [0.2, 0, 0, 1] as const } };
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__inner wrap">
        <div className="hero__text">
          <motion.p className="eyebrow hero__eyebrow" {...rise(LINE_DELAY)}>{t("hero.eyebrow")}</motion.p>
          <motion.h1 id="hero-title" className="hero__title" {...rise(LINE_DELAY + 0.1)}>{t("hero.title")}</motion.h1>
          <motion.p className="hero__lead" {...rise(LINE_DELAY + 0.25)}>{t("hero.lead")}</motion.p>
          <motion.div className="hero__cta" {...rise(LINE_DELAY + 0.4)}>
            <StoreBadge />
            <span className="hero__note">{t("hero.note")}</span>
          </motion.div>
        </div>
        <div className="hero__stage">
          <BrandRing className="hero__ring" delay={0.2} />
          <motion.div
            className="hero__phone"
            initial={isReduced ? false : { opacity: 0, y: 80 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.1, delay: 1.1, ease: [0.2, 0, 0, 1] }}
          >
            <AppPhone screen="home" label={t("hero.phoneLabel")} />
          </motion.div>
        </div>
      </div>
      <div className="hero__fade" aria-hidden="true" />
    </section>
  );
}
