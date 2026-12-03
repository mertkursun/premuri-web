import { Check, MapPin, MessageSquare, Phone, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useReducedMotion } from "motion/react";
import { Avatar, StatusBar } from "../app/kit";
import "./screens.css";

const HOLD_MS = 3000;
const SENT_MS = 3200;
const CHANNELS = [
  { key: "push", Icon: Smartphone },
  { key: "location", Icon: MapPin },
  { key: "sms", Icon: MessageSquare },
  { key: "call", Icon: Phone },
] as const;

/** Emergency screen on its dark ground: hold for 3 seconds, then the channels light up. Loops while live. */
export default function SosScreen({ live = true }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  const isReduced = useReducedMotion();
  const [loopPhase, setPhase] = useState<"hold" | "sent">("hold");
  const phase = isReduced ? "sent" : loopPhase;

  useEffect(() => {
    if (isReduced || !live) return undefined;
    let timer = 0;
    const toSent = () => { setPhase("sent"); timer = window.setTimeout(toHold, SENT_MS); };
    const toHold = () => { setPhase("hold"); timer = window.setTimeout(toSent, HOLD_MS + 400); };
    timer = window.setTimeout(toSent, HOLD_MS + 400);
    return () => {
      window.clearTimeout(timer);
      setPhase("hold");
    };
  }, [live, isReduced]);

  const isSent = phase === "sent";
  return (
    <div className="app s-sos">
      <StatusBar />
      <div className="app__body">
        <div className="app__title s-sos__title">{t("sos.title")}</div>
        <div className="s-hold">
          <svg viewBox="0 0 100 100" className="s-hold__ring" aria-hidden="true">
            <circle cx="50" cy="50" r="46" className="s-hold__track" />
            <circle key={phase} cx="50" cy="50" r="46" pathLength={1} className={phase === "hold" && live ? "s-hold__fill is-live" : isSent ? "s-hold__fill s-hold__fill--full" : "s-hold__fill"} />
          </svg>
          <span className="s-hold__btn">{isSent ? <Check size={46} strokeWidth={3} /> : "SOS"}</span>
        </div>
        <div className="s-sos__cap">{isSent ? t("sos.sent") : t("sos.hold")}</div>
        <ul className="s-channels">
          {CHANNELS.map(({ key, Icon }, i) => (
            <li key={key} className={isSent ? "s-channel is-on" : "s-channel"} style={{ transitionDelay: isSent ? `${i * 160}ms` : "0ms" }}>
              <Icon size={16} /> <span>{t(`sos.${key}`)}</span> <Check size={14} className="s-channel__tick" />
            </li>
          ))}
        </ul>
        <div className="s-people">
          <Avatar name="Ayşe" slot={0} /><Avatar name="Mehmet" slot={1} />
          <span className="app__sub s-people__text">{t("sos.people")}</span>
        </div>
        <div className="s-contacts">
          {(["ayse", "mehmet"] as const).map((key, i) => (
            <div key={key} className="s-contact">
              <Avatar name={t(`sos.contacts.${key}.name`)} slot={i} />
              <div>
                <div className="app__strong">{t(`sos.contacts.${key}.name`)}</div>
                <div className="app__sub">{t(`sos.contacts.${key}.rel`)}</div>
              </div>
              <Phone size={16} className="s-contact__call" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
