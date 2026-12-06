import { ChevronRight, CircleDot, FileText, Footprints, Settings, Stethoscope, Timer, TriangleAlert, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTween } from "../../../hooks/useTween";
import { AppShell, StackHeader } from "../app/kit";
import { Chip, IconBox } from "../app/widgets";
import "./screens.css";

const SIZE = 125;
const R = 54;
const TOTAL_WEEKS = 40;
/** Which week the screen shows: the mid-pregnancy sample, or the due week (the pregnancy story's last stop, where its dial reads 40). */
export type PregnancyVariant = "mid" | "term";
const VARIANTS: Record<PregnancyVariant, { weeks: number; copy: string; hasCheckups: boolean }> = {
  mid: { weeks: 24.4, copy: "preg", hasCheckups: true },
  term: { weeks: 40, copy: "preg.term", hasCheckups: false },
};
const TOOLS: ReadonlyArray<{ key: string; icon: LucideIcon; pro?: boolean }> = [
  { key: "contractions", icon: Timer },
  { key: "kicks", icon: Footprints },
  { key: "danger", icon: TriangleAlert },
  { key: "report", icon: FileText, pro: true },
];

function Hero({ live, variant }: { live: boolean; variant: PregnancyVariant }) {
  const { t } = useTranslation("screens");
  const { weeks, copy } = VARIANTS[variant];
  const share = useTween(weeks / TOTAL_WEEKS, live, 1.4) || (live ? 0 : weeks / TOTAL_WEEKS);
  const angle = share * Math.PI * 2 - Math.PI / 2;
  const tip = { x: SIZE / 2 + R * Math.cos(angle), y: SIZE / 2 + R * Math.sin(angle) };
  const circ = 2 * Math.PI * R;
  return (
    <div className="a-panel a-panel--night s-preghero">
      <div className="s-pring" style={{ width: `calc(var(--u) * ${SIZE})`, height: `calc(var(--u) * ${SIZE})` }}>
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} className="s-pring__track" />
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} className="s-pring__fill" strokeDasharray={`${circ * share} ${circ}`} />
          <circle cx={tip.x} cy={tip.y} r="6" className="s-pring__tip" fill="#14172b" stroke="#9db6ff" />
        </svg>
        <div className="s-pring__center">
          <span className="s-bignum app__num">{Math.floor(weeks)}</span>
          <span className="app__caption">{t("preg.unit")}</span>
        </div>
      </div>
      <div className="app__grow s-side">
        <span className="app__num s-preghead">{t(`${copy}.headline`)}</span>
        <span className="app__caption">{t(`${copy}.trimester`)}</span>
        <span className="app__caption">{t("preg.edd")}</span>
        <span><Chip tone="sunk">{t("preg.estimated")}</Chip></span>
      </div>
    </div>
  );
}

function Checkup({ title, weeks, state }: { title: string; weeks: string; state: string }) {
  return (
    <div className="a-card app__row">
      <IconBox icon={Stethoscope} />
      <div className="app__grow s-side">
        <span className="app__heading">{title}</span>
        <span className="app__row" style={{ gap: "calc(var(--u) * 8)", flexWrap: "wrap" }}>
          <span className="app__caption">{weeks}</span>
          <Chip tone="soft" icon={CircleDot}>{state}</Chip>
        </span>
      </div>
      <ChevronRight className="a-row__chev" />
    </div>
  );
}

/** Pregnancy hub: the week, this week's development card, next checkups and the tool grid. */
export default function PregnancyScreen({ live = true, variant = "mid" }: { live?: boolean; variant?: PregnancyVariant }) {
  const { t } = useTranslation("screens");
  const { copy, hasCheckups } = VARIANTS[variant];
  return (
    <AppShell>
      <StackHeader title={t("preg.title")} trailing={Settings} />
      <Hero live={live} variant={variant} />
      <div className="a-card s-devcard">
        <div className="app__row" style={{ justifyContent: "space-between" }}>
          <span className="app__heading">{t("preg.cardTitle")}</span>
          <span className="app__row s-link">{t("preg.allWeeks")}<ChevronRight /></span>
        </div>
        <div className="app__row" style={{ alignItems: "flex-start", gap: "calc(var(--u) * 14)" }}>
          <span className="s-womb" aria-hidden="true"><span /></span>
          <div className="app__grow s-side">
            <span className="app__caption">{t(`${copy}.week`)}</span>
            <span className="app__strong">{t(`${copy}.size`)}</span>
            <span className="app__caption">{t(`${copy}.measure`)}</span>
          </div>
        </div>
        <p className="app__caption s-clamp3">{t(`${copy}.text`)}</p>
      </div>
      {hasCheckups ? (
        <>
          <div className="app__row" style={{ justifyContent: "space-between" }}>
            <span className="app__heading">{t("preg.checkups")}</span>
            <span className="s-link">{t("preg.allCheckups")}</span>
          </div>
          <Checkup title={t("preg.c1")} weeks={t("preg.c1weeks")} state={t("preg.now")} />
          <Checkup title={t("preg.c2")} weeks={t("preg.c2weeks")} state={t("preg.c2state")} />
        </>
      ) : null}
      <span className="app__heading">{t("preg.tools")}</span>
      <div className="s-tools">
        {TOOLS.map(({ key, icon, pro }) => (
          <div key={key} className="a-card s-tool">
            <div className="app__row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
              <IconBox icon={icon} />
              {pro ? <Chip tone="soft">Pro</Chip> : null}
            </div>
            <span className="app__strong">{t(`preg.tool.${key}`)}</span>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
