import { Bell, CheckSquare, ChevronRight, Pill, Stethoscope } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useReducedMotion } from "motion/react";
import DayRing, { type RingBead } from "../app/DayRing";
import { AppShell, Avatar, Mark } from "../app/kit";
import { useTween } from "../../../hooks/useTween";
import "./screens.css";

const GIVE_AT_MS = 1700;

/** Group dashboard: day ring, the next dose with the swipe rail, today's list. */
export default function HomeScreen({ live = true }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  const isReduced = useReducedMotion();
  const [isTimerDone, setIsTimerDone] = useState(false);
  const lit = useTween(8.15, live, 1.4);
  const isGiven = isReduced ? true : isTimerDone;

  useEffect(() => {
    if (isReduced || !live) return undefined;
    const timer = window.setTimeout(() => setIsTimerDone(true), GIVE_AT_MS);
    return () => {
      window.clearTimeout(timer);
      setIsTimerDone(false);
    };
  }, [live, isReduced]);

  const beads: RingBead[] = [
    { hour: 7.5, status: "done", slot: 2 },
    { hour: 8, status: isGiven ? "done" : "pending", slot: 0 },
    { hour: 13, status: "pending" },
    { hour: 16.5, status: "pending" },
    { hour: 20, status: "pending" },
  ];

  return (
    <AppShell tab="home">
      <div className="app__row">
        <Mark size={30} />
        <div className="app__grow">
          <div className="app__strong">{t("home.group")}</div>
          <div className="app__sub">{t("home.caption")}</div>
        </div>
        <span className="a-iconbox s-bell"><Bell /></span>
      </div>

      <div className="a-panel s-ringpanel">
        <DayRing litHours={lit} beads={beads} size={196}>
          <div>
            <div className="s-bignum app__num">{isGiven ? "2" : "1"}/5</div>
            <div className="s-ringcap">{t("home.done")}</div>
          </div>
        </DayRing>
        <div className="s-ringcap">{t("home.ringToday")}</div>
      </div>

      <div className="a-card s-next">
        <div className="app__row">
          <span className="a-iconbox"><Pill /></span>
          <div className="app__grow">
            <div className="app__sub">{t("home.nextDose")}</div>
            <div className="app__strong">{t("home.med")}</div>
            <div className="app__sub">{t("home.medDetail")}</div>
          </div>
          <span className="app__num s-time">08:00</span>
        </div>
        <div className={isGiven ? "s-rail s-rail--done" : "s-rail"}>
          <span className="s-rail__label">{isGiven ? t("home.given") : t("home.swipe")}</span>
          <span className="s-rail__thumb">{isGiven ? <Avatar name="Ayşe" slot={0} /> : <ChevronRight />}</span>
        </div>
      </div>

      <div className="a-card s-list">
        <div className="app__row">
          <span className="a-iconbox"><Stethoscope /></span>
          <div className="app__grow">
            <div className="app__strong">{t("home.appt")}</div>
            <div className="app__sub">{t("home.apptWho")}</div>
          </div>
          <span className="app__num">16:30</span>
        </div>
        <div className="app__row s-list__row">
          <span className="a-iconbox"><CheckSquare /></span>
          <div className="app__grow">
            <div className="app__strong">{t("home.task")}</div>
            <div className="app__sub">{t("home.taskWho")}</div>
          </div>
          <span className="app__num">18:00</span>
        </div>
      </div>
    </AppShell>
  );
}
