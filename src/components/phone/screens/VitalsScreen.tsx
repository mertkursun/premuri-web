import { Bluetooth, HeartPulse, Scale } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, Chip } from "../app/kit";
import { useTween } from "../../../hooks/useTween";
import "./screens.css";

const SERIES = [128, 124, 126, 121, 123, 119, 118];
const W = 300;
const H = 90;

function toPath(values: readonly number[]): string {
  const min = 110;
  const max = 132;
  return values
    .map((v, i) => `${i === 0 ? "M" : "L"}${(i / (values.length - 1)) * W} ${H - ((v - min) / (max - min)) * H}`)
    .join(" ");
}

/** Blood pressure from a Bluetooth cuff: counting numbers and a trend line that draws itself. */
export default function VitalsScreen({ live = true }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  const sys = Math.round(useTween(118, live, 1.3));
  const dia = Math.round(useTween(76, live, 1.3));
  const pulse = Math.round(useTween(72, live, 1.1));
  return (
    <AppShell tab="home">
      <div className="app__title">{t("vitals.title")}</div>
      <div className="a-card">
        <div className="app__row">
          <span className="a-iconbox"><HeartPulse /></span>
          <div className="app__grow">
            <div className="app__strong">{t("vitals.bp")}</div>
            <div className="app__sub">{t("vitals.by")}</div>
          </div>
          <Chip tone="soft"><Bluetooth size={11} strokeWidth={2.6} /> {t("vitals.device")}</Chip>
        </div>
        <div className="s-bp app__num">
          {sys}<span className="s-bp__slash">/</span>{dia}
          <span className="s-bp__unit">mmHg</span>
        </div>
        <svg className="s-chart" viewBox={`-6 -6 ${W + 12} ${H + 12}`} aria-hidden="true">
          <path d={toPath(SERIES)} className={live ? "s-chart__line is-live" : "s-chart__line"} pathLength={1} />
          {SERIES.map((v, i) => (
            <circle key={i} cx={(i / (SERIES.length - 1)) * W} cy={H - ((v - 110) / 22) * H} r="3.4" className="s-chart__dot" />
          ))}
        </svg>
        <div className="app__sub">{t("vitals.trend")}</div>
      </div>
      <div className="a-card app__row">
        <span className="a-iconbox"><HeartPulse /></span>
        <div className="app__grow app__strong">{t("vitals.pulse")}</div>
        <span className="app__num">{pulse} <span className="app__sub">{t("vitals.bpm")}</span></span>
      </div>
      <div className="a-card app__row">
        <span className="a-iconbox"><Scale /></span>
        <div className="app__grow app__strong">{t("vitals.weight")}</div>
        <span className="app__num">68,4 <span className="app__sub">kg</span></span>
      </div>
    </AppShell>
  );
}
