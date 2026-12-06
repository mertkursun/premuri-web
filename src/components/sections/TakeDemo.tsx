import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react";
import { Check, ChevronsRight, Pill } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Reveal from "../ui/Reveal";
import SplitText from "../ui/SplitText";
import { useDrift } from "../ui/scrollLinked";
import "./TakeDemo.css";

const HANDLE = 56;
const PAD = 4;
const COMMIT_AT = 0.78;
const BURST = Array.from({ length: 16 }, (_, i) => ({
  angle: (i / 16) * Math.PI * 2 + (i % 2) * 0.2,
  dist: 74 + (i % 3) * 22,
  color: ["#4f6bec", "#7a5cf0", "#d2559b", "#ffc46b"][i % 4],
}));
const SPRING = { type: "spring", duration: 0.45, bounce: 0 } as const;

/** Interactive demo: drag (or press Enter on) the handle, the dose ring closes and the care team dots light up. */
export default function TakeDemo() {
  const { t } = useTranslation("home");
  const isReduced = useReducedMotion();
  const track = useRef<HTMLDivElement>(null);
  const cards = useRef<HTMLDivElement>(null);
  /* The card drifts a little against the page as the section passes. */
  const drift = useDrift(cards);
  const [maxX, setMaxX] = useState(0);
  const [isTaken, setIsTaken] = useState(false);
  const didDrag = useRef(false);
  const x = useMotionValue(0);
  const ring = useMotionValue(0);
  const labelOpacity = useTransform(x, [0, Math.max(maxX, 1) * 0.45], [1, 0]);
  const fillWidth = useTransform(x, (v) => v + HANDLE + PAD);
  useMotionValueEvent(x, "change", (v) => {
    if (!isTaken) ring.set(Math.min(1, v / Math.max(maxX, 1)) * 0.35);
  });

  useEffect(() => {
    const node = track.current;
    if (!node) return undefined;
    const measure = () => setMaxX(Math.max(0, node.clientWidth - HANDLE - PAD * 2));
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    measure();
    return () => observer.disconnect();
  }, []);

  const complete = () => {
    if (isTaken) return;
    setIsTaken(true);
    animate(x, maxX, SPRING);
    animate(ring, 1, { duration: isReduced ? 0 : 0.7, ease: [0.2, 0, 0, 1] });
    navigator.vibrate?.([20, 40, 60]);
  };
  const reset = () => {
    setIsTaken(false);
    animate(x, 0, SPRING);
    animate(ring, 0, { duration: 0.3 });
  };
  const onDragEnd = () => {
    requestAnimationFrame(() => { didDrag.current = false; });
    if (x.get() >= maxX * COMMIT_AT) complete();
    else animate(x, 0, SPRING);
  };

  return (
    <section className="take" id="try" aria-labelledby="take-title">
      <div className="take__inner wrap">
        <div className="take__copy">
          <Reveal as="p" className="eyebrow take__eyebrow">{t("take.eyebrow")}</Reveal>
          <SplitText id="take-title" className="take__title" text={t("take.title")} />
          <Reveal as="p" index={2} className="take__lead">{t("take.lead")}</Reveal>
          <Reveal as="p" index={3} className="take__note">{t("take.note")}</Reveal>
        </div>
        <motion.div ref={cards} className="take__cards" style={{ y: drift }}>
          <div className={isTaken ? "take__card is-taken" : "take__card"} data-spot>
            <div className="take__head">
              <span className="take__pill" aria-hidden="true"><Pill size={22} /></span>
              <div className="take__who"><strong>{t("take.medName")}</strong><span>{t("take.medMeta")}</span></div>
              <div className="take__ring" role="img" aria-label={`${t("take.ringLabel")}: ${isTaken ? "1/1" : "0/1"}`}>
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <circle cx="50" cy="50" r="42" className="take__rtrack" />
                  <motion.circle cx="50" cy="50" r="42" className="take__rfill" style={{ pathLength: ring }} />
                </svg>
                <span className="serif-num take__rnum" aria-hidden="true">{isTaken ? "1/1" : "0/1"}</span>
                {isTaken && !isReduced ? BURST.map((b, i) => (
                  <motion.i
                    key={i} className="take__spark" style={{ background: b.color }}
                    initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                    animate={{ x: Math.cos(b.angle) * b.dist, y: Math.sin(b.angle) * b.dist, scale: 0, opacity: 0 }}
                    transition={{ duration: 0.9, ease: [0.2, 0, 0, 1], delay: 0.1 }}
                  />
                )) : null}
              </div>
            </div>
            <div ref={track} className="take__track">
              <motion.div className="take__fill" style={{ width: fillWidth }} />
              <motion.span className="take__label" style={{ opacity: labelOpacity }}>{t("take.swipe")}<ChevronsRight size={18} aria-hidden="true" /></motion.span>
              <span className="take__label take__label--done" aria-hidden={!isTaken}>{t("take.done")}</span>
              <motion.button
                type="button" className="take__handle" style={{ x }} aria-label={t("take.swipeAria")} disabled={isTaken}
                drag={isTaken ? false : "x"} dragConstraints={{ left: 0, right: maxX }} dragElastic={0} dragMomentum={false}
                onDragStart={() => { didDrag.current = true; }} onDragEnd={onDragEnd} onClick={() => { if (!didDrag.current) complete(); }}
              >
                {isTaken ? <Check size={24} strokeWidth={3} /> : <ChevronsRight size={24} />}
              </motion.button>
            </div>
            <div className="take__seen" role="status">
              <span className="take__dots" aria-hidden="true">
                {[0, 1, 2].map((i) => <i key={i} className="take__dot" style={{ transitionDelay: isTaken ? `${0.5 + i * 0.2}s` : "0s" }} />)}
              </span>
              {isTaken ? <span>{t("take.told")}</span> : null}
              {isTaken ? <button type="button" className="take__reset" data-magnetic onClick={reset}>{t("take.reset")}</button> : null}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
