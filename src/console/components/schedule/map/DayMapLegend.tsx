import { useTranslation } from "react-i18next";

export interface LegendEntry { key: string; name: string | null; colorToken: string; count: number }

/** Who is which colour on the map, with the number of visits drawn. */
export function DayMapLegend({ entries }: { entries: readonly LegendEntry[] }) {
  const { t } = useTranslation("console");
  return (
    <ul className="pc-map__legend" aria-label={t("dayMap.legend")}>
      {entries.map((entry) => (
        <li key={entry.key}>
          <span className="pc-map__dot" style={{ background: `var(${entry.colorToken})` }} aria-hidden="true" />
          {entry.name ?? t("dayRoute.unknownCarer")}
          <span className="pc-caption pc-num">{t("dayMap.visits", { count: entry.count })}</span>
        </li>
      ))}
    </ul>
  );
}
