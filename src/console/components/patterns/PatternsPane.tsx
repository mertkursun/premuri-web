import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChartNoAxesColumn } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { SUGGEST_NS } from "../../i18n/ns";
import { addDays, localDay } from "../../lib/format";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchPatterns, KIND_CODES, NO_FILTER, type PatternFilter, type Patterns, type PatternSection } from "../../services/patterns";
import { Button } from "../ui/Button";
import { FilterSelect } from "../ui/FilterSelect";
import { Segment } from "../ui/Segment";
import { EmptyState, LoadError, LoadingState } from "../ui/states";
import { SectionView } from "./SectionView";
import "../../styles/suggest.css";

const PERIODS = [3, 6, 12] as const;
/** The incidents page lists at most this many days. */
const LINK_DAYS = 92;
/** The server takes at most 366 days. */
const monthsBack = (today: string, months: number): string => {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - months);
  return addDays(date.toISOString().slice(0, 10), 1);
};
const sectionKey = (section: PatternSection) => `${section.type}:${section.facilityId ?? ""}`;

function usePatterns(orgId: string, from: string, to: string, filter: PatternFilter, isOn: boolean) {
  return useQuery<Patterns, OrgError>({
    queryKey: ["pc", "org", orgId, "patterns", from, to, filter],
    queryFn: () => orThrow(fetchPatterns(orgId, from, to, filter)),
    enabled: isOn,
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function PatternsPane() {
  const { t } = useTranslation(SUGGEST_NS);
  const { t: words } = useTranslation("console");
  const { orgId, role, timeZone } = useOrgScope();
  const today = localDay(useNow(), timeZone);
  const [months, setMonths] = useState<(typeof PERIODS)[number]>(3);
  const [chosen, setChosen] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ unitId: string | null; kind: string | null; area: string | null }>({ unitId: null, kind: null, area: null });
  const from = monthsBack(today, months);
  /* The unfiltered answer names the sections and the filter choices; a filter asks the server again. */
  const all = usePatterns(orgId, from, today, NO_FILTER, true);
  const sections = all.data?.sections ?? [];
  const base = sections.find((item) => sectionKey(item) === chosen) ?? sections[0] ?? null;
  const isFiltered = picked.unitId !== null || picked.kind !== null || picked.area !== null;
  const narrowed = usePatterns(orgId, from, today, { ...NO_FILTER, ...picked, facilityId: picked.unitId ? (base?.facilityId ?? null) : null }, isFiltered && base !== null);
  const read = isFiltered ? narrowed : all;
  const section = isFiltered ? (narrowed.data?.sections.find((item) => base !== null && sectionKey(item) === sectionKey(base)) ?? null) : base;

  const choose = (key: string) => { setChosen(key); setPicked({ unitId: null, kind: null, area: null }); };
  const labelOf = (item: PatternSection) => {
    if (item.type === "unassigned") return [item.name, t("patterns.sectionName.unassigned")].filter(Boolean).join(" · ");
    return item.type === "home" ? t("patterns.sectionName.home") : (item.name ?? t(`patterns.sectionName.${item.type}`));
  };
  const labels = sections.map(labelOf);
  const fullLabel = (item: PatternSection) => (labels.indexOf(labelOf(item)) === labels.lastIndexOf(labelOf(item)) ? labelOf(item) : `${labelOf(item)} · ${t(`patterns.sectionName.${item.type}`)}`);
  const kindName = (code: string) => (base?.type === "home" || code === "return_overdue" ? t(`patterns.kind.${code}`) : words(`facility.incidents.kind.${code}`));
  const isHome = base?.type === "home";
  /* A coordinator with one unit sees which one, without a choice. */
  const onlyUnit = role === "coordinator" && base?.units.length === 1 ? base.units[0] : undefined;

  const body = () => {
    const error = all.error ?? (isFiltered ? narrowed.error : null);
    if (error) {
      if (error.dbCode === "PGRST202" || error.dbCode === "42883") return <p className="pc-caption">{t("unavailable")}</p>;
      return <LoadError error={error} onRetry={() => void read.refetch()} />;
    }
    /* The kept answer belongs to another period or filter: its numbers are not shown. */
    if (!all.data || !read.data || all.isPlaceholderData || read.isPlaceholderData) return <><LoadingState /><p className="pc-caption pc-center">{t("patterns.loading")}</p></>;
    if (!base) {
      return role === "coordinator"
        ? <EmptyState icon={ChartNoAxesColumn} title={t("patterns.noUnits")} body={t("patterns.noUnitsBody")} />
        : <EmptyState icon={ChartNoAxesColumn} title={t("patterns.none")} />;
    }
    if (!section) return <LoadingState />;
    if (!section.isEnough) {
      return (
        <EmptyState
          icon={ChartNoAxesColumn}
          title={t(section.total === 0 ? "patterns.none" : "patterns.fewTitle")}
          body={section.total === 0 ? undefined : t("patterns.fewBody", { count: section.total, min: read.data.minRecords })}
          action={months === 12 ? undefined : <Button variant="outline" onClick={() => setMonths(12)}>{t("patterns.show12")}</Button>}
        />
      );
    }
    return (
      <>
        <SectionView section={section} from={from} to={today} min={read.data.minRecords} isLinked={section.type !== "unassigned" && addDays(from, LINK_DAYS - 1) >= today} kindName={kindName} unitId={picked.unitId} isKindPicked={picked.kind !== null} isShared={sections.filter((item) => item.facilityId === section.facilityId).length > 1} />
        <p className="pc-caption pc-patterns__note">{t("patterns.note")}</p>
      </>
    );
  };

  return (
    <div className="pc-stack">
      {sections.length > 1 && base ? <Segment label={t("patterns.section")} value={sectionKey(base)} options={sections.map((item) => ({ value: sectionKey(item), label: fullLabel(item) }))} onChange={choose} /> : null}
      <section className="pc-card pc-panel pc-patterns" aria-label={t("patterns.patterns")}>
        <div className="pc-panel__bar pc-patterns__bar">
          <FilterSelect id="patterns-period" label={t("patterns.period")} value={months === 3 ? null : String(months)} allLabel={t("patterns.months", { count: 3 })} options={PERIODS.slice(1).map((value) => ({ value: String(value), label: t("patterns.months", { count: value }) }))} onChange={(next) => setMonths(next === "12" ? 12 : next === "6" ? 6 : 3)} />
          {onlyUnit ? <span className="pc-caption">{t("patterns.byUnit")}: {onlyUnit.name}</span> : null}
          {base && !isHome && base.type !== "unassigned" && !onlyUnit ? <FilterSelect id="patterns-unit" label={t("patterns.byUnit")} value={picked.unitId} allLabel={t("patterns.allChoices")} options={base.units.map((unit) => ({ value: unit.id, label: unit.name }))} onChange={(unitId) => setPicked({ ...picked, unitId })} /> : null}
          {base && isHome ? <FilterSelect id="patterns-area" label={t("patterns.byArea")} value={picked.area} allLabel={t("patterns.allChoices")} options={base.areas.map((area) => ({ value: area, label: area }))} onChange={(area) => setPicked({ ...picked, area })} /> : null}
          {base ? <FilterSelect id="patterns-kind" label={t("patterns.byKind")} value={picked.kind} allLabel={t("patterns.allChoices")} options={KIND_CODES[base.type].map((code) => ({ value: code, label: kindName(code) }))} onChange={(kind) => setPicked({ ...picked, kind })} /> : null}
        </div>
        {body()}
      </section>
    </div>
  );
}
