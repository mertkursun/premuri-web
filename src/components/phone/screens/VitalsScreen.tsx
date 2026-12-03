import { Droplet, Footprints, HeartPulse, RefreshCw, Scale, Thermometer, Wind, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTween } from "../../../hooks/useTween";
import { AppShell, TabHeader } from "../app/kit";
import "./screens.css";

const POINTS = [128, 124, 131, 122, 126, 121, 118] as const;
const W = 310;
const H = 56;
const PAD = 6;

function pathFor(progress: number): string {
  const min = Math.min(...POINTS);
  const max = Math.max(...POINTS);
  const coords = POINTS.map((v, i) => [PAD + (i / (POINTS.length - 1)) * (W - PAD * 2), PAD + ((max - v) / (max - min)) * (H - PAD * 2)] as const);
  const visible = coords.slice(0, Math.max(2, Math.ceil(progress * coords.length)));
  return visible.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
}

interface Tile { icon: LucideIcon; tone: string; key: "pulse" | "sugar" | "oxygen" | "weight" | "temp" | "steps"; value?: string; unit?: string; when?: string }

const TILES: readonly Tile[] = [
  { icon: HeartPulse, tone: "#d2559b", key: "pulse", value: "72", unit: "bpm", when: "03.12.2026" },
  { icon: Droplet, tone: "#8a5a00", key: "sugar" },
  { icon: Wind, tone: "#3a5bd9", key: "oxygen", value: "97", unit: "%", when: "03.12.2026" },
  { icon: Scale, tone: "#7a5cf0", key: "weight", value: "68.4", unit: "kg", when: "02.12.2026" },
  { icon: Thermometer, tone: "#565b78", key: "temp" },
  { icon: Footprints, tone: "#0f6e5c", key: "steps", value: "4.213", when: "t" },
];

/** Vitals tab: the blood-pressure hero with the 7-day line, a tile per vital, Apple Health sync. */
export default function VitalsScreen({ live = true }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  const progress = useTween(1, live, 1.6) || (live ? 0 : 1);
  return (
    <AppShell tab="vitals">
      <TabHeader title={t("vitals.title")} />
      <div className="a-panel a-panel--night s-bp">
        <span className="app__caption">{t("vitals.bpWhen")}</span>
        <div className="app__row s-bp__row">
          <span className="s-bp__value app__num">120/80</span>
          <span className="app__caption">mmHg</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="s-spark" aria-hidden="true">
          <defs>
            <linearGradient id="spark" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#7fa2ff" /><stop offset="0.5" stopColor="#b7a8ff" /><stop offset="1" stopColor="#f1a7d6" />
            </linearGradient>
          </defs>
          <path d={pathFor(progress)} stroke="url(#spark)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
        <div className="app__row" style={{ justifyContent: "space-between" }}>
          <span className="app__caption">{t("vitals.average")}</span>
          <span className="app__strong">124/82</span>
        </div>
      </div>

      <div className="s-tiles">
        {TILES.map(({ icon: Icon, tone, key, value, unit, when }) => (
          <div key={key} className="s-tile">
            <span className="app__row" style={{ gap: "calc(var(--u) * 4)" }}>
              <Icon style={{ color: tone, width: "calc(var(--u) * 16)", height: "calc(var(--u) * 16)" }} />
              <span className="app__caption">{t(`vitals.${key}`)}</span>
            </span>
            {value ? (
              <>
                <span className="s-tile__value app__num">{value}{unit ? <small className="app__caption"> {unit}</small> : null}</span>
                <span className="app__caption">{when === "t" ? t("vitals.today") : when}</span>
              </>
            ) : (
              <span style={{ color: "var(--a-muted)" }}>{t("vitals.noData")}</span>
            )}
          </div>
        ))}
      </div>
      <div className="a-btn a-btn--soft"><RefreshCw />{t("vitals.sync")}</div>
    </AppShell>
  );
}
