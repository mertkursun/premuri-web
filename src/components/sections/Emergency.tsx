import { animate, motion, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react";
import { Check, MapPin, MessageSquare, Phone, Smartphone } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import Reveal from "../ui/Reveal";
import SplitText from "../ui/SplitText";
import "./Emergency.css";

const HOLD_SECONDS = 3;
const REWIND_SECONDS = 0.18;
const CHANNELS = [
  { key: "push", Icon: Smartphone },
  { key: "location", Icon: MapPin },
  { key: "sms", Icon: MessageSquare },
  { key: "call", Icon: Phone },
] as const;
const HAPTIC_HOLD = [40, 60, 40];
const HAPTIC_SENT = [30, 50, 30, 50, 140];
const FALL_STEPS = ["impact", "still", "ask", "sos"] as const;

/** Interactive demo: press and hold for three seconds, then the notification channels light up. */
export default function Emergency() {
  const { t } = useTranslation("home");
  const progress = useMotionValue(0);
  const secondsLeft = useTransform(progress, (p) => Math.max(0, Math.ceil((1 - p) * HOLD_SECONDS)));
  const controls = useRef<ReturnType<typeof animate> | null>(null);
  const [isSent, setIsSent] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const isReduced = useReducedMotion();
  const btn = useRef<HTMLButtonElement>(null);
  const fall = useRef<HTMLOListElement>(null);
  const isFallShown = useInView(fall, { once: true, amount: 0.5 });
  const glowOpacity = useTransform(progress, [0, 1], [0, 1]);
  const glowScale = useTransform(progress, [0, 1], [0.7, 1.35]);
  useMotionValueEvent(progress, "change", (p) => btn.current?.style.setProperty("--p", p.toFixed(3)));

  const start = () => {
    if (isSent || controls.current) return;
    setIsHolding(true);
    navigator.vibrate?.(HAPTIC_HOLD);
    controls.current = animate(progress, 1, {
      duration: (1 - progress.get()) * HOLD_SECONDS,
      ease: "linear",
      onComplete: () => {
        controls.current = null;
        setIsHolding(false);
        setIsSent(true);
        navigator.vibrate?.(HAPTIC_SENT);
      },
    });
  };
  const cancel = () => {
    if (isSent || !controls.current) return;
    setIsHolding(false);
    navigator.vibrate?.(0);
    controls.current.stop();
    controls.current = null;
    animate(progress, 0, { duration: REWIND_SECONDS });
  };
  const reset = () => {
    progress.set(0);
    setIsSent(false);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if ((event.key === " " || event.key === "Enter") && !event.repeat) {
      event.preventDefault();
      start();
    }
  };
  const onKeyUp = (event: KeyboardEvent) => {
    if (event.key === " " || event.key === "Enter") cancel();
  };

  return (
    <section className="sos" id="emergency" aria-labelledby="sos-title">
      <div className="sos__inner wrap">
        <div className="sos__copy">
          <Reveal as="p" className="eyebrow sos__eyebrow">{t("sos.eyebrow")}</Reveal>
          <SplitText id="sos-title" className="sos__title" text={t("sos.title")} />
          <Reveal as="p" index={2} className="sos__lead">{t("sos.lead")}</Reveal>
          <ol ref={fall} className="sos__fall" aria-label={t("sos.fallLabel")}>
            {FALL_STEPS.map((id, i) => (
              <motion.li
                key={id}
                initial={isReduced ? false : { clipPath: "inset(0 100% 0 0 round 16px)" }}
                animate={isFallShown ? { clipPath: "inset(0 0% 0 0 round 16px)" } : undefined}
                transition={{ duration: 0.6, delay: i * 0.14, ease: [0.2, 0, 0, 1] }}
              ><span className="num sos__n">{i + 1}</span>{t(`sos.fall.${id}`)}</motion.li>
            ))}
          </ol>
          <Reveal as="p" className="sos__fine">{t("sos.fine")}</Reveal>
        </div>
        <Reveal className="sos__demo" index={1}>
          <button
            type="button"
            ref={btn}
            data-magnetic
            className={`sos__btn${isSent ? " is-sent" : ""}${isHolding ? " is-holding" : ""}`}
            onPointerDown={start}
            onPointerUp={cancel}
            onPointerLeave={cancel}
            onPointerCancel={cancel}
            onKeyDown={onKeyDown}
            onKeyUp={onKeyUp}
            onContextMenu={(e) => e.preventDefault()}
            aria-label={t("sos.btnAria")}
          >
            <motion.span className="sos__glow" style={{ opacity: glowOpacity, scale: glowScale }} aria-hidden="true" />
            {isHolding || isSent ? [0, 1, 2].map((i) => <span key={i} className="sos__ripple" style={{ animationDelay: `${i * 0.5}s` }} aria-hidden="true" />) : null}
            <svg viewBox="0 0 100 100" className="sos__ring" aria-hidden="true">
              <circle cx="50" cy="50" r="46" className="sos__track" />
              <motion.circle cx="50" cy="50" r="46" className="sos__fill" style={{ pathLength: progress }} />
            </svg>
            <span className="sos__face">{isSent ? <Check size={56} strokeWidth={3} /> : "SOS"}</span>
          </button>
          <p className="sos__status" role="status">
            {isSent ? t("sos.sent") : <>{t("sos.hold")} <motion.span className="num">{secondsLeft}</motion.span></>}
          </p>
          <ul className="sos__channels">
            {CHANNELS.map(({ key, Icon }, i) => (
              <li key={key} className={isSent ? "is-on" : undefined} style={{ transitionDelay: isSent ? `${i * 160}ms` : "0ms", animationDelay: `${i * 160}ms` }}>
                <Icon size={18} aria-hidden="true" /> {t(`sos.channels.${key}`)}
                <Check size={16} className="sos__tick" aria-hidden="true" />
              </li>
            ))}
          </ul>
          {isSent ? <button type="button" className="sos__reset" onClick={reset}>{t("sos.reset")}</button> : <p className="sos__demo-note">{t("sos.demoNote")}</p>}
        </Reveal>
      </div>
    </section>
  );
}
