import { ChevronRight, Languages, Phone, Siren, Thermometer } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../app/kit";
import { IconBox, Segmented } from "../app/widgets";
import "./screens.css";
import "./story.css";

const READINGS = ["r1", "r2"] as const;
const TEMPERATURE_TAB = 3;
/** Quoted signs are not repeated on the site: each card is drawn as blank lines. */
const SIGN_CARDS = [0, 1] as const;

/** Growth › Temperature: the link to the official list and the logged readings (sample values). */
function TemperatureLog() {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="care">
      <StackHeader title={t("babyFever.growthTitle")} />
      <Segmented items={t("babyFever.tabs", { returnObjects: true }) as string[]} active={TEMPERATURE_TAB} />
      <div className="a-card app__row">
        <IconBox icon={Thermometer} />
        <span className="app__grow t-line"><span className="app__heading">{t("babyFever.linkTitle")}</span><span className="app__caption">{t("babyFever.linkSub")}</span></span>
        <ChevronRight className="a-row__chev" />
      </div>
      <p className="t-section">{t("babyFever.section")}</p>
      <div className="a-card">
        {READINGS.map((key) => (
          <div key={key} className="t-rowline"><span className="app__grow t-line"><span className="app__strong">{t(`babyFever.${key}`)}</span><span className="app__caption">{t(`babyFever.${key}sub`)}</span></span><ChevronRight className="a-row__chev" /></div>
        ))}
      </div>
    </AppShell>
  );
}

/** Fever and danger signs: the emergency actions, then each official source with its source line and link. */
function DangerSigns() {
  const { t } = useTranslation("screens");
  const translated = t("babyFever.translated");
  return (
    <AppShell space="care">
      <StackHeader title={t("babyFever.title")} />
      <span className="a-btn a-btn--emergency"><Phone />{t("babyFever.call")}</span>
      <div className="t-fever__pair">
        <span className="a-btn a-btn--soft">{t("babyFever.doctor")}</span>
        <span className="a-btn t-fever__sos"><Siren />{t("babyFever.sos")}</span>
      </div>
      <div className="t-line t-fever__source">
        <span className="app__strong">{t("babyFever.source")}</span>
        <span className="app__caption">{t("babyFever.page")}</span>
        <span className="t-linkrow t-fever__open">{t("babyFever.open")}</span>
      </div>
      {translated ? <div className="t-info t-fever__note"><Languages /><span>{translated}</span></div> : null}
      {SIGN_CARDS.map((card) => <div key={card} className="a-card t-skel"><i /><i /></div>)}
      <div className="t-line t-fever__source">
        <span className="app__strong">{t("babyFever.source2")}</span>
        <span className="t-linkrow t-fever__open">{t("babyFever.open")}</span>
      </div>
    </AppShell>
  );
}

/** The fever night: the logged reading first, then (once `live`) the list from the official sources. */
export default function FeverScreen({ live = true }: { live?: boolean }) {
  return live ? <DangerSigns /> : <TemperatureLog />;
}
