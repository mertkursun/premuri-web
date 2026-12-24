import { useTranslation } from "react-i18next";
import { OVERVIEW_FILTERS, type OverviewFilter, type OverviewKind } from "../../lib/overviewModel";
import { KindIcon } from "../ui/PriorityChip";
import { RollingNumber } from "../ui/RollingNumber";

interface KpiStripProps {
  /** Null while the first answer is on its way: tiles stand, numbers are a dash. */
  counts: Record<OverviewKind, number> | null;
  onSite: number;
  active: OverviewFilter | null;
  formatNumber: (value: number) => string;
  onToggle: (kind: OverviewKind) => void;
}

/** The watch strip: seven counters that are also filters (DESIGN-CONSOLE §8.4). */
export function KpiStrip({ counts, onSite, active, formatNumber, onToggle }: KpiStripProps) {
  const { t } = useTranslation("console");
  return (
    <div className="pc-kpis" role="group" aria-label={t("overview.strip")}>
      {OVERVIEW_FILTERS.map((kind) => (
        <button key={kind} type="button" className={`pc-kpi pc-kpi--${kind}`} data-alarm={(kind === "sos" && (counts?.sos ?? 0) > 0) || undefined} aria-pressed={active === kind} onClick={() => onToggle(kind)}>
          <span className="pc-kpi__label">
            <KindIcon kind={kind} size={16} />
            {t(`overview.kpi.${kind}`)}
          </span>
          <span className="pc-kpi__value">
            <RollingNumber value={counts ? formatNumber(counts[kind]) : t("common.none")} />
          </span>
          {kind === "ok" && counts ? <span className="pc-kpi__note pc-num">{t("overview.onSite", { count: onSite })}</span> : null}
        </button>
      ))}
    </div>
  );
}
