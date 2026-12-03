import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useGalleryDepth } from "../../hooks/useGalleryDepth";
import { useIsDesktop } from "../../hooks/useMedia";
import AppPhone from "../phone/AppPhone";
import type { ScreenKey } from "../phone/registry";
import "./Gallery.css";

const ORDER: readonly ScreenKey[] = ["home", "meds", "vitals", "visit", "sos", "cycle", "team", "pregnancy"];

function Items() {
  const { t } = useTranslation("home");
  return (
    <>
      {ORDER.map((key) => (
        <figure key={key} className="gal__item">
          <AppPhone screen={key} label={t(`gallery.items.${key}.title`)} className="gal__phone" />
          <figcaption>
            <strong>{t(`gallery.items.${key}.title`)}</strong>
            <span>{t(`gallery.items.${key}.body`)}</span>
          </figcaption>
        </figure>
      ))}
    </>
  );
}

/** Desktop: vertical scroll becomes a measured horizontal pan. Narrow screens: native scroll-snap. */
export default function Gallery() {
  const { t } = useTranslation("home");
  const isDesktop = useIsDesktop();
  const isReduced = useReducedMotion();
  const isPinned = isDesktop && !isReduced;
  const outer = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [distance, setDistance] = useState(0);
  const { scrollYProgress } = useScroll({ target: outer, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -distance]);
  useGalleryDepth(track, x, isPinned);

  useEffect(() => {
    const node = track.current;
    if (!node || !isPinned) return undefined;
    const measure = () => setDistance(Math.max(0, node.scrollWidth - window.innerWidth));
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [isPinned]);

  const note = <p className="gal__note">{t("gallery.note")}</p>;
  const heading = (
    <div className="gal__intro">
      <p className="eyebrow">{t("gallery.eyebrow")}</p>
      <h2 id="gallery-title">{t("gallery.title")}</h2>
      <p>{t("gallery.lead")}</p>
    </div>
  );

  if (!isPinned) {
    return (
      <section className="gal gal--native" id="screens" aria-labelledby="gallery-title">
        <div className="wrap">{heading}</div>
        <div className="gal__scroller" tabIndex={0} role="group" aria-label={t("gallery.scrollLabel")}>
          <Items />
        </div>
        <div className="wrap">{note}</div>
      </section>
    );
  }
  return (
    <section ref={outer} className="gal" id="screens" aria-labelledby="gallery-title" style={{ height: `calc(${distance}px + 100svh)` }}>
      <div className="gal__sticky">
        <motion.div ref={track} className="gal__track" style={{ x }}>
          {heading}
          <Items />
          <span className="gal__end" aria-hidden="true" />
        </motion.div>
        {note}
      </div>
    </section>
  );
}
