import { ArrowLeftRight, BriefcaseMedical, CalendarDays, Shield, Siren, Smile, User, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useReducedMotion } from "motion/react";
import DayRing, { type RingBead } from "../app/DayRing";
import { AppShell, Avatar, BellButton, HelpButton, RoundButton } from "../app/kit";
import { Bead, Chip, IconBox, SwipeRail } from "../app/widgets";
import { useTween } from "../../../hooks/useTween";
import "./screens.css";

const GIVE_AT_MS = 1700;
const NOW_HOURS = 8.25;
const DOSE_HOUR = 8;

type Space = "personal" | "care";

/** Home dashboard: personal space (default) or the care group's view of the same screen. */
export default function HomeScreen({ live = true, space = "personal" }: { live?: boolean; space?: Space }) {
  const { t } = useTranslation("screens");
  const isReduced = useReducedMotion();
  const isCare = space === "care";
  const [isTimerDone, setIsTimerDone] = useState(false);
  const lit = useTween(NOW_HOURS, live, 1.4);
  const isGiven = isReduced ? true : isTimerDone;

  useEffect(() => {
    if (isReduced || !live) return undefined;
    const timer = window.setTimeout(() => setIsTimerDone(true), GIVE_AT_MS);
    return () => {
      window.clearTimeout(timer);
      setIsTimerDone(false);
    };
  }, [live, isReduced]);

  const beads: RingBead[] = [{ hour: DOSE_HOUR, status: isGiven ? "done" : "late", slot: 0 }];
  const med = t("home.med");

  return (
    <AppShell tab="home" space={space}>
      <div className="a-head">
        <Avatar name={isCare ? "Nur" : "Ayşe"} slot={isCare ? 3 : 1} large />
        <div className="app__grow">
          <div className="a-head__name">{isCare ? t("home.patient") : t("home.user")}</div>
          <div className="app__caption">{isCare ? t("home.group") : t("home.greeting")}</div>
        </div>
        <HelpButton />
        <BellButton count={isCare ? undefined : 3} />
        <RoundButton icon={ArrowLeftRight} />
      </div>

      <div className="a-panel s-ringpanel">
        <div className="app__row" style={{ justifyContent: "space-between" }}>
          <span className="app__caption">{t("home.today")}</span>
          <Chip tone={isCare ? "admin" : "soft"} icon={isCare ? Shield : User}>{isCare ? t("home.admin") : t("home.personal")}</Chip>
        </div>
        <div className="app__row" style={{ gap: "calc(var(--u) * 16)" }}>
          <DayRing litHours={lit} beads={beads} size={150}>
            <div>
              <div className="s-bignum app__num">{isGiven ? "1" : "0"}/1</div>
              <div className="app__caption">{t("home.completed")}</div>
            </div>
          </DayRing>
          <div className="app__grow s-side">
            <span className="app__caption" style={{ fontSize: "calc(var(--u) * 17)" }}>{t("home.nextUp")}</span>
            {isGiven ? (
              <span className="app__strong">{t("home.allDone")}</span>
            ) : (
              <>
                <span className="app__num">{t("home.now")}</span>
                <span className="s-clamp app__caption" style={{ fontSize: "calc(var(--u) * 17)" }}>{med}</span>
              </>
            )}
          </div>
        </div>
        {isCare ? (
          <div className="a-avatars">
            <Avatar name="Ayşe" slot={0} />
            <Avatar name="Mehmet" slot={1} />
            <Avatar name="Zeynep" slot={2} />
          </div>
        ) : null}
      </div>

      <div className="a-btn a-btn--emergency"><Siren />{t("home.help")}</div>
      {isCare ? null : <div className="a-btn a-btn--glow"><Smile />{t("home.okay")}</div>}

      <div className={isGiven ? "a-card s-dose s-dose--gone" : "a-card s-dose"}>
        <div className="app__row">
          <Bead status="late" />
          <div className="app__grow s-side">
            <span className="app__caption">{isCare ? t("home.nextDose") : t("home.yourNext")}</span>
            <span className="app__heading s-clamp">{med}</span>
            <span className="app__caption" style={{ color: "var(--a-warning)" }}>{t("home.late")}</span>
          </div>
          <span className="app__num">08:00</span>
        </div>
        <SwipeRail label={isCare ? t("home.swipeGive") : t("home.swipeTake")} />
      </div>

      <div className="s-carousel">
        <ShortcutCard icon={CalendarDays} title={t("home.calendar")} caption={t("home.calendarCaption")} />
        <ShortcutCard icon={BriefcaseMedical} title={isCare ? t("home.medCard") : t("home.myCard")} caption={t("home.cardCaption")} tone="danger" />
        <ShortcutCard icon={Siren} title={t("home.contacts")} tone="danger" />
      </div>
    </AppShell>
  );
}

function ShortcutCard({ icon, title, caption, tone }: { icon: LucideIcon; title: string; caption?: string; tone?: "danger" }) {
  return (
    <div className="a-card s-short">
      <span className={tone === "danger" ? "s-tone-danger" : undefined}><IconBox icon={icon} /></span>
      <div>
        <div className="app__strong">{title}</div>
        {caption ? <div className="app__caption">{caption}</div> : null}
      </div>
    </div>
  );
}
