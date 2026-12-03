import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "motion/react";
import { Activity } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";

const LINE = "M0 52 C20 50 32 30 52 34 S86 56 108 36 S150 16 172 24 S196 20 220 14";
const SYS_FROM = 104;
const SYS_TO = 118;

/** Blood-pressure sparkline that draws itself as the card scrolls through the viewport, reading counts with it. */
export default function BpCard() {
  const { t } = useTranslation("home");
  const isReduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const reading = useRef<HTMLSpanElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 92%", "center 50%"] });
  const draw = useTransform(scrollYProgress, [0, 1], isReduced ? [1, 1] : [0, 1]);
  useMotionValueEvent(draw, "change", (p) => {
    if (reading.current) reading.current.textContent = String(Math.round(SYS_FROM + (SYS_TO - SYS_FROM) * p));
  });
  return (
    <div ref={ref} className="take__card take__bp" data-spot>
      <div className="take__head">
        <span className="take__pill take__pill--bp" aria-hidden="true"><Activity size={22} /></span>
        <div className="take__who"><strong>{t("take.bpLabel")}</strong><span>{t("take.bpNote")}</span></div>
        <p className="take__read serif-num"><span ref={reading}>{isReduced ? SYS_TO : SYS_FROM}</span>/76 <small>{t("take.bpUnit")}</small></p>
      </div>
      <svg viewBox="0 0 220 70" className="take__spark-line" fill="none" strokeLinecap="round" aria-hidden="true">
        <path d={LINE} stroke="rgba(255,255,255,.12)" strokeWidth="2" />
        <motion.path d={LINE} stroke="url(#bp-grad)" strokeWidth="3.5" style={{ pathLength: draw }} />
        <defs>
          <linearGradient id="bp-grad" x1="0" x2="1"><stop offset="0" stopColor="#7fa2ff" /><stop offset="1" stopColor="#f1a7d6" /></linearGradient>
        </defs>
      </svg>
    </div>
  );
}
