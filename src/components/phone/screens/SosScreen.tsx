import { CircleCheck, CircleHelp, Mail, MessageSquareText, Phone, BellRing, Siren, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useReducedMotion } from "motion/react";
import { AppShell, StackHeader } from "../app/kit";
import "./screens.css";

const HOLD_S = 3;
const SENT_AT_MS = 3300;
const DIAMETER = 204;
const STROKE = 8;
const OUTER = DIAMETER + (STROKE + 10) * 2;
const RADIUS = (OUTER - STROKE) / 2;
const CIRC = 2 * Math.PI * RADIUS;

function ReachTile({ icon: Icon, value, label }: { icon: LucideIcon; value: number; label: string }) {
  return (
    <div className="s-reach__tile">
      <Icon />
      <span className="app__num" style={{ fontSize: "calc(var(--u) * 22)" }}>{value}</span>
      <span className="app__caption">{label}</span>
    </div>
  );
}

function Sent() {
  const { t } = useTranslation("screens");
  return (
    <>
      <CircleCheck className="s-sosicon" style={{ color: "var(--a-success)" }} />
      <h2 className="s-sosdisplay">{t("sos.sentTitle")}</h2>
      <p className="s-sosbody">{t("sos.sentBody")}</p>
      <div className="a-card s-reach">
        <ReachTile icon={BellRing} value={3} label={t("sos.push")} />
        <ReachTile icon={MessageSquareText} value={1} label={t("sos.sms")} />
        <ReachTile icon={Mail} value={0} label={t("sos.email")} />
      </div>
      <div className="a-btn a-btn--ghost"><Phone />{t("sos.callServices")}</div>
      <div className="a-btn a-btn--glow">{t("sos.done")}</div>
      <span className="s-link s-link--c">{t("sos.viewContacts")}</span>
    </>
  );
}

function Hold({ secondsLeft, isLive }: { secondsLeft: number; isLive: boolean }) {
  const { t } = useTranslation("screens");
  return (
    <>
      <h2 className="s-sosdisplay">{t("sos.title")}</h2>
      <div className="s-hold" style={{ width: `calc(var(--u) * ${OUTER})`, height: `calc(var(--u) * ${OUTER})` }}>
        <svg viewBox={`0 0 ${OUTER} ${OUTER}`} aria-hidden="true">
          <circle cx={OUTER / 2} cy={OUTER / 2} r={RADIUS} className="s-hold__track" strokeWidth={STROKE} />
          <circle cx={OUTER / 2} cy={OUTER / 2} r={RADIUS} className={isLive ? "s-hold__fill is-live" : "s-hold__fill"} strokeWidth={STROKE} strokeDasharray={CIRC} strokeDashoffset={isLive ? undefined : CIRC} style={{ ["--circ" as string]: CIRC, animationDuration: `${HOLD_S}s` }} />
        </svg>
        <div className="s-hold__disc">
          <Siren />
          <span className="app__heading">{t("sos.hold")}</span>
        </div>
      </div>
      <div className="s-sosstatus">
        <span className="app__heading">{isLive ? t("sos.countdown", { n: secondsLeft }) : t("sos.holdHint")}</span>
        <p className="s-sosbody">{t("sos.subtitle")}</p>
      </div>
      <div className="a-btn a-btn--ghost"><Phone />{t("sos.callServices")}</div>
    </>
  );
}

/** Emergency alert: hold the red disc for 3 seconds, then the receipt of who was notified. */
export default function SosScreen({ live = true }: { live?: boolean }) {
  const isReduced = useReducedMotion();
  const [isSent, setIsSent] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(HOLD_S);

  useEffect(() => {
    if (!live || isReduced) return undefined;
    const sent = window.setTimeout(() => setIsSent(true), SENT_AT_MS);
    const tick = window.setInterval(() => setSecondsLeft((n) => Math.max(1, n - 1)), 1000);
    return () => {
      window.clearTimeout(sent);
      window.clearInterval(tick);
      setIsSent(false);
      setSecondsLeft(HOLD_S);
    };
  }, [live, isReduced]);

  return (
    <AppShell space="dark">
      <StackHeader trailing={CircleHelp} />
      <div className="s-sos">{isSent || isReduced ? <Sent /> : <Hold secondsLeft={secondsLeft} isLive={live} />}</div>
    </AppShell>
  );
}
