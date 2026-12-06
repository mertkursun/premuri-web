import { Activity, AlarmClock, CalendarClock, ChevronLeft, CircleCheck, List, Pill, Smile, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, Avatar, RoundButton } from "../app/kit";
import "./screens.css";
import "./story.css";

const TYPES: readonly { key: string; icon: LucideIcon }[] = [
  { key: "all", icon: List }, { key: "med", icon: Pill }, { key: "vital", icon: Activity }, { key: "task", icon: CircleCheck },
];
const ROWS: readonly { who: "nur" | "mehmet"; slot: number; text: string; sub?: string; icon?: LucideIcon; time: string }[] = [
  { who: "nur", slot: 3, text: "vitalText", sub: "vitalSub", icon: Activity, time: "09:14" },
  { who: "nur", slot: 3, text: "medText", sub: "medSub", icon: Pill, time: "08:31" },
  { who: "nur", slot: 3, text: "checkinText", icon: Smile, time: "07:52" },
  { who: "mehmet", slot: 1, text: "dutyText", icon: CalendarClock, time: "07:30" },
];

/** Care feed: type and person filters, then the day's events on one thread line, newest first. */
export default function FeedScreen() {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="care">
      <div className="a-head a-head--stack">
        <RoundButton icon={ChevronLeft} />
        <h1 className="a-head__title">{t("feed.title")}</h1>
        <RoundButton icon={AlarmClock} primary />
      </div>
      <div className="t-filters">
        {TYPES.map(({ key, icon: Icon }, index) => <span key={key} className={index === 0 ? "t-filter t-filter--on" : "t-filter"}><Icon />{t(`feed.${key}`)}</span>)}
      </div>
      <div className="t-filters">
        <span className="t-filter t-filter--on">{t("feed.everyone")}</span>
        <span className="t-filter t-filter--person"><Avatar name={t("feed.nur")} slot={3} />{t("feed.nur")}</span>
        <span className="t-filter t-filter--person"><Avatar name={t("feed.mehmet")} slot={1} />{t("feed.mehmet")}</span>
      </div>
      <p className="t-day"><strong>{t("feed.day")}</strong>{t("feed.date")}</p>
      <div className="t-feed">
        {ROWS.map(({ who, slot, text, sub, icon: Icon, time }) => (
          <div key={text} className="t-feedrow">
            <Avatar name={t(`feed.${who}`)} slot={slot} />
            <span className="t-line">
              <span><strong>{t(`feed.${who}`)}</strong> {t(`feed.${text}`)}</span>
              {sub && Icon ? <span className="t-sub"><Icon />{t(`feed.${sub}`)}</span> : null}
            </span>
            <span className="t-time">{time}</span>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
