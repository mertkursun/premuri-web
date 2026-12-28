import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import { SUGGEST_NS } from "../../i18n/ns";
import { FACILITY_PATHS } from "../../routes/facilityPaths";
import { withQuery } from "../../routes/paths";
import { slotRange, type PatternSection } from "../../services/patterns";
import { INCIDENT_KINDS } from "../../types/facilityGaps2";
import { Breakdown } from "./Breakdown";
import { HeatGrid } from "./HeatGrid";

interface Props { section: PatternSection; from: string; to: string; min: number; isLinked: boolean; kindName: (code: string) => string;
  /** The filters in force, carried into the links. `isShared`: the facility has a second section of another type. */
  unitId: string | null; isKindPicked: boolean; isShared: boolean }

export function SectionView({ section, from, to, min, isLinked, kindName, unitId, isKindPicked, isShared }: Props) {
  const { t } = useTranslation(SUGGEST_NS);
  const { t: words } = useTranslation("console");
  const { format } = useOrgScope();
  const slots = section.grid[0]?.map((_, slot) => section.grid.reduce((sum, day) => sum + (day[slot] ?? 0), 0)) ?? [];
  const most = Math.max(0, ...slots);
  /* The incidents page lists incidents only, and at most this range. */
  const link = (over: Record<string, string>) => (isLinked && section.facilityId ? withQuery(FACILITY_PATHS.incidents, { facility: section.facilityId, from, to, ...(unitId ? { unit: unitId } : {}), ...over }) : null);
  /* The incidents page cannot tell the two types apart, so a kind there would mix them. */
  const kindLink = (code: string) => (!isShared && INCIDENT_KINDS.some((kind) => kind === code) ? link({ kind: code }) : null);
  return (
    <div className="pc-patterns__body">
      <p className="pc-caption pc-num">{t("patterns.total", { count: isKindPicked ? section.filteredTotal : section.total, from: format.day(from), to: format.day(to) })}</p>
      {section.isFilteredEnough ? (
        <div className="pc-patterns__set">
          {most > 0 ? <p className="pc-num">{t("patterns.busiest", { range: slotRange(slots.indexOf(most)), count: most })}</p> : null}
          <HeatGrid grid={section.grid} />
        </div>
      ) : (
        <p role="status">{t("patterns.fewKind", { count: section.filteredTotal, min })}</p>
      )}
      <Breakdown title={t("patterns.byKind")} rows={section.byKind} nameOf={(row) => kindName(row.key ?? "")} hrefOf={kindLink} />
      <Breakdown title={t("patterns.byUnit")} rows={section.byUnit} nameOf={(row) => row.name ?? t("patterns.noUnit")} hrefOf={(id) => link({ unit: id })} />
      <Breakdown title={t("patterns.byArea")} rows={section.byArea} nameOf={(row) => row.name ?? t("patterns.noArea")} />
      <Breakdown title={t("patterns.byPlace")} rows={section.byPlace} nameOf={(row) => words(`facility.incidents.place.${row.key ?? ""}`)} />
    </div>
  );
}
