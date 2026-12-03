import { Share2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, Avatar, Chip } from "../app/kit";
import "./screens.css";

const MEMBERS = [
  { key: "ayse", name: "Ayşe", tone: "ok" },
  { key: "mehmet", name: "Mehmet", tone: "warn" },
  { key: "zeynep", name: "Zeynep", tone: "soft" },
] as const;

/** Care group: members with roles, availability and the invite code. */
export default function TeamScreen({ live = true }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  return (
    <AppShell tab="profile">
      <div className="app__title">{t("team.title")}</div>
      {MEMBERS.map((m, i) => (
        <div key={m.key} className={live ? "a-card app__row s-member is-live" : "a-card app__row s-member"} style={{ animationDelay: `${i * 120}ms` }}>
          <Avatar name={m.name} slot={i} />
          <div className="app__grow">
            <div className="app__strong">{m.name}</div>
            <div className="app__sub">{t(`team.${m.key}.role`)}</div>
          </div>
          <Chip tone={m.tone}>{t(`team.${m.key}.status`)}</Chip>
        </div>
      ))}
      <div className="a-card s-duty">
        <div className="app__sub">{t("team.duty")}</div>
        <div className="app__strong">{t("team.dutyWho")}</div>
      </div>
      <div className="a-panel s-invite">
        <div className="s-invite__label">{t("team.invite")}</div>
        <div className="s-invite__code app__num">K7M2QX</div>
        <span className="s-btn s-btn--light"><Share2 size={14} /> {t("team.share")}</span>
      </div>
    </AppShell>
  );
}
