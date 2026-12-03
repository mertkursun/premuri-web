import { CalendarClock, ChevronLeft, ChevronRight, Eye, Flame, HeartHandshake, Settings, ShieldCheck, UserRoundPlus, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Avatar, AppShell, RoundButton } from "../app/kit";
import { IconBox } from "../app/widgets";
import "./screens.css";

interface Member { key: "ayse" | "mehmet" | "zeynep"; icon: LucideIcon; roleClass: string; dot: string }
const MEMBERS: readonly Member[] = [
  { key: "ayse", icon: ShieldCheck, roleClass: "s-role--admin", dot: "var(--a-success)" },
  { key: "mehmet", icon: HeartHandshake, roleClass: "s-role--caregiver", dot: "var(--a-warning)" },
  { key: "zeynep", icon: Eye, roleClass: "s-role--viewer", dot: "var(--a-muted)" },
];

/** Care group members: duty roster entry, one card per member with role and availability. */
export default function TeamScreen({ live = true }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="care">
      <div className="a-head a-head--stack">
        <RoundButton icon={ChevronLeft} />
        <h1 className="a-head__title">{t("team.title")}</h1>
        <RoundButton icon={Settings} />
        <RoundButton icon={UserRoundPlus} primary />
      </div>
      <div className="a-card app__row">
        <IconBox icon={CalendarClock} />
        <div className="app__grow s-side">
          <span className="app__strong">{t("team.duty")}</span>
          <span className="app__caption">{t("team.dutySub")}</span>
        </div>
        <ChevronRight className="a-row__chev" />
      </div>
      {MEMBERS.map(({ key, icon: Icon, roleClass, dot }, i) => (
        <div key={key} className={live ? "a-card app__row s-member is-live" : "a-card app__row s-member"} style={{ animationDelay: `${i * 120}ms`, alignItems: "flex-start" }}>
          <Avatar name={t(`team.${key}.name`)} slot={i} large />
          <div className="app__grow s-side">
            <span className="app__heading">{t(`team.${key}.name`)}</span>
            <span className="app__caption">{t(`team.${key}.email`)}</span>
            <span className="s-badges">
              <span className={`a-chip ${roleClass}`}><Icon />{t(`team.${key}.role`)}</span>
              <span className="s-avail" style={{ color: dot }}><i style={{ background: dot }} />{t(`team.${key}.status`)}</span>
            </span>
          </div>
        </div>
      ))}
      <div className="a-btn a-btn--ghost"><Flame />{t("team.burnout")}</div>
    </AppShell>
  );
}
