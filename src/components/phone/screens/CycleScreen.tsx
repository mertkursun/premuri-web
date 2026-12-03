import { ChartColumn, ChevronLeft, ChevronRight, Settings } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTween } from "../../../hooks/useTween";
import { AppShell, StackHeader } from "../app/kit";
import { Chip } from "../app/widgets";
import "./screens.css";

const RING = 120;
const R = 50;
const UNTIL_DAYS = 9;
const CYCLE_DAYS = 28;
const PREDICTED = new Set([12, 13, 14, 15, 16]);
const LOGGED = new Set([1, 2]);
const TODAY = 3;
/** December 2026 starts on a Tuesday: one leading day (30 Nov) in a Monday-first grid. */
const GRID: readonly { day: number; outside?: boolean }[] = [
  { day: 30, outside: true },
  ...Array.from({ length: 31 }, (_, i) => ({ day: i + 1 })),
  ...Array.from({ length: 10 }, (_, i) => ({ day: i + 1, outside: true })),
];
const WEEKDAYS = ["w1", "w2", "w3", "w4", "w5", "w6", "w7"] as const;
const LEGEND = ["period", "predicted", "fertile", "today", "ovulation", "logged"] as const;

function Hero({ live }: { live: boolean }) {
  const { t } = useTranslation("screens");
  const share = useTween((CYCLE_DAYS - UNTIL_DAYS) / CYCLE_DAYS, live, 1.4) || (live ? 0 : (CYCLE_DAYS - UNTIL_DAYS) / CYCLE_DAYS);
  const circ = 2 * Math.PI * R;
  return (
    <div className="a-panel a-panel--night s-preghero">
      <div className="s-pring" style={{ width: `calc(var(--u) * ${RING})`, height: `calc(var(--u) * ${RING})` }}>
        <svg viewBox={`0 0 ${RING} ${RING}`} aria-hidden="true">
          <circle cx={RING / 2} cy={RING / 2} r={R} className="s-pring__track" />
          <circle cx={RING / 2} cy={RING / 2} r={R} className="s-pring__fill" strokeDasharray={`${circ * share} ${circ}`} />
        </svg>
        <div className="s-pring__center">
          <span className="s-bignum app__num">{UNTIL_DAYS}</span>
          <span className="app__caption">{t("cycle.unit")}</span>
        </div>
      </div>
      <div className="app__grow s-side">
        <span className="app__num s-preghead">{t("cycle.until")}</span>
        <span className="app__caption">{t("cycle.range")}</span>
        <span className="app__row" style={{ gap: "calc(var(--u) * 8)", flexWrap: "wrap" }}>
          <Chip tone="soft">{t("cycle.estimated")}</Chip>
          <Chip tone="sunk">{t("cycle.mode")}</Chip>
        </span>
      </div>
    </div>
  );
}

function dayClass(day: number, outside: boolean | undefined, live: boolean): string {
  const isIn = !outside;
  return [
    "s-day",
    isIn && PREDICTED.has(day) ? "s-day--pred" : "",
    isIn && day === TODAY ? "s-day--today" : "",
    outside ? "s-day--out" : "",
    live ? "is-live" : "",
  ].join(" ");
}

/** Cycle screen: status hero, quick actions, month grid with the legend. Predictions are marked as estimates. */
export default function CycleScreen({ live = true }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  return (
    <AppShell>
      <StackHeader title={t("cycle.title")} trailing={[ChartColumn, Settings]} />
      <Hero live={live} />
      <div className="app__row">
        <span className="a-btn a-btn--soft s-quick">{t("cycle.started")}</span>
        <span className="a-btn a-btn--soft s-quick">{t("cycle.logToday")}</span>
      </div>
      <div className="a-card">
        <div className="app__row s-month">
          <span className="app__heading app__grow">{t("cycle.month")}</span>
          <ChevronLeft className="a-row__chev" /><ChevronRight className="a-row__chev" />
        </div>
        <div className="s-grid">
          {WEEKDAYS.map((w) => <span key={w} className="s-grid__wd">{t(`cycle.${w}`)}</span>)}
          {GRID.map(({ day, outside }, i) => (
            <span key={i} className={dayClass(day, outside, live)} style={{ animationDelay: `${i * 14}ms` }}>
              {day}
              {!outside && LOGGED.has(day) ? <i className="s-day__dot" /> : null}
            </span>
          ))}
        </div>
        <ul className="s-legend">
          {LEGEND.map((item) => <li key={item} className={`s-legend__item s-legend__item--${item}`}>{t(`cycle.legend.${item}`)}</li>)}
        </ul>
      </div>
      <div className="app__caption">{t("cycle.note")}</div>
    </AppShell>
  );
}
