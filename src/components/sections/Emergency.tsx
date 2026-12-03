import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { Check, MapPin, MessageSquare, Phone, Smartphone } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import "./Emergency.css";

const HOLD_SECONDS = 3;
const REWIND_SECONDS = 0.18;
const CHANNELS = [
  { key: "push", Icon: Smartphone },
  { key: "location", Icon: MapPin },
  { key: "sms", Icon: MessageSquare },
  { key: "call", Icon: Phone },
] as const;
const FALL_STEPS = ["impact", "still", "ask", "sos"] as const;

/** Interactive demo: press and hold for three seconds, then the notification channels light up. */
export default function Emergency() {
  const { t } = useTranslation("home");
  const progress = useMotionValue(0);
  const secondsLeft = useTransform(progress, (p) => Math.max(0, Math.ceil((1 - p) * HOLD_SECONDS)));
  const controls = useRef<ReturnType<typeof animate> | null>(null);
  const [isSent, setIsSent] = useState(false);

  const start = () => {
    if (isSent || controls.current) return;
    controls.current = animate(progress, 1, {
      duration: (1 - progress.get()) * HOLD_SECONDS,
      ease: "linear",
      onComplete: () => {
        controls.current = null;
        setIsSent(true);
      },
    });
  };
  const cancel = () => {
    if (isSent || !controls.current) return;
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
          <p className="eyebrow sos__eyebrow">{t("sos.eyebrow")}</p>
          <h2 id="sos-title" className="sos__title">{t("sos.title")}</h2>
          <p className="sos__lead">{t("sos.lead")}</p>
          <ol className="sos__fall" aria-label={t("sos.fallLabel")}>
            {FALL_STEPS.map((id, i) => (
              <li key={id}><span className="num sos__n">{i + 1}</span>{t(`sos.fall.${id}`)}</li>
            ))}
          </ol>
          <p className="sos__fine">{t("sos.fine")}</p>
        </div>
        <div className="sos__demo">
          <button
            type="button"
            className={isSent ? "sos__btn is-sent" : "sos__btn"}
            onPointerDown={start}
            onPointerUp={cancel}
            onPointerLeave={cancel}
            onPointerCancel={cancel}
            onKeyDown={onKeyDown}
            onKeyUp={onKeyUp}
            onContextMenu={(e) => e.preventDefault()}
            aria-label={t("sos.btnAria")}
          >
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
              <li key={key} className={isSent ? "is-on" : undefined} style={{ transitionDelay: isSent ? `${i * 160}ms` : "0ms" }}>
                <Icon size={18} aria-hidden="true" /> {t(`sos.channels.${key}`)}
                <Check size={16} className="sos__tick" aria-hidden="true" />
              </li>
            ))}
          </ul>
          {isSent ? <button type="button" className="sos__reset" onClick={reset}>{t("sos.reset")}</button> : <p className="sos__demo-note">{t("sos.demoNote")}</p>}
        </div>
      </div>
    </section>
  );
}
