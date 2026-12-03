import { Footprints, Luggage, ScanLine, Timer } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, Chip } from "../app/kit";
import { useTween } from "../../../hooks/useTween";
import "./screens.css";

const TOOLS = [
  { key: "contractions", Icon: Timer },
  { key: "kicks", Icon: Footprints },
  { key: "bag", Icon: Luggage },
  { key: "scans", Icon: ScanLine },
] as const;
const WEEK = 24;
const CIRC = 2 * Math.PI * 44;

/** Pregnancy hub: forty-week ring, weekly development card, tools. Information only. */
export default function PregnancyScreen({ live = true }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  const progress = useTween(WEEK / 40, live, 1.4);
  const week = Math.round(useTween(WEEK, live, 1.4));
  return (
    <AppShell tab="profile">
      <div className="app__title">{t("preg.title")}</div>
      <div className="a-panel app__row s-pregpanel">
        <div className="s-pring">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="44" className="s-pring__track" />
            <circle cx="50" cy="50" r="44" className="s-pring__fill" strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - progress)} />
          </svg>
          <div className="s-pring__center">
            <span className="s-bignum app__num">{week}</span>
            <span className="s-ringcap">{t("preg.unit")}</span>
          </div>
        </div>
        <div className="app__grow">
          <div className="s-pregtitle">{t("preg.headline")}</div>
          <div className="s-ringcap">{t("preg.trimester")}</div>
          <div className="s-ringcap">{t("preg.edd")}</div>
          <Chip tone="soft">{t("preg.estimated")}</Chip>
        </div>
      </div>
      <div className="a-card">
        <div className="app__sub">{t("preg.cardTitle")}</div>
        <div className="app__strong">{t("preg.size")}</div>
        <div className="app__sub">{t("preg.measure")}</div>
      </div>
      <div className="s-tools">
        {TOOLS.map(({ key, Icon }) => (
          <div key={key} className="a-card s-tool">
            <span className="a-iconbox"><Icon /></span>
            <div className="app__strong">{t(`preg.tools.${key}`)}</div>
          </div>
        ))}
      </div>
      <div className="app__sub">{t("preg.disclaimer")}</div>
    </AppShell>
  );
}
