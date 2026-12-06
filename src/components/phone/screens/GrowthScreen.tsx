import { ChevronRight, Thermometer } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, StackHeader } from "../app/kit";
import { IconBox, Segmented } from "../app/widgets";
import "./screens.css";
import "./story.css";

const TABS = ["weight", "length", "head", "fever"] as const;
const LEGEND = ["band", "median", "points"] as const;
const ROWS = ["m1", "m2", "m3"] as const;
/** Chart geometry in a 100 x 60 box: the WHO band, its median and the baby's readings (sample values). */
const BAND = "0,52 25,34 50,24 75,17 100,12 100,30 75,35 50,42 25,50 0,60";
const MEDIAN = "0,56 25,42 50,33 75,26 100,21";
const POINTS: readonly (readonly [number, number])[] = [[2, 55], [48, 36], [96, 24]];

/** Baby growth: measure tabs, the chart on the WHO band, its legend, the measurements and the link to the fever list. */
export default function GrowthScreen() {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="care">
      <StackHeader title={t("growth.title")} />
      <Segmented items={TABS.map((tab) => t(`growth.${tab}`))} active={0} />
      <div className="a-card t-growth">
        <svg viewBox="-2 6 104 58" className="t-growth__chart" aria-hidden="true" focusable="false">
          <polygon points={BAND} className="t-growth__band" />
          <polyline points={MEDIAN} className="t-growth__median" />
          <polyline points={POINTS.map((point) => point.join(",")).join(" ")} className="t-growth__line" />
          {POINTS.map(([x, y]) => <circle key={x} cx={x} cy={y} r={2.2} className="t-growth__dot" />)}
        </svg>
        {LEGEND.map((key) => <span key={key} className={`app__caption t-growth__key t-growth__key--${key}`}>{t(`growth.${key}`)}</span>)}
      </div>
      <p className="t-section">{t("growth.section")}</p>
      <div className="a-card">
        {ROWS.map((key) => (
          <div key={key} className="t-rowline"><span className="app__grow t-line"><span className="app__strong">{t(`growth.${key}`)}</span><span className="app__caption">{t(`growth.${key}sub`)}</span></span></div>
        ))}
      </div>
      <div className="a-card app__row">
        <IconBox icon={Thermometer} />
        <span className="app__grow t-line"><span className="app__heading">{t("growth.feverTitle")}</span><span className="app__caption">{t("growth.feverSub")}</span></span>
        <ChevronRight className="a-row__chev" />
      </div>
    </AppShell>
  );
}
