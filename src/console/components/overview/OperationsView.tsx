import { Check, SearchX, UserRound } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLiveAlerts } from "../../hooks/liveContext";
import { useAlertActions } from "../../hooks/useAlertActions";
import { usePatientAreas, useTeams } from "../../hooks/orgQueries";
import { useDebounced } from "../../hooks/useDebounced";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useOverviewPages } from "../../hooks/useOverviewPages";
import { useScope, type Scope } from "../../hooks/useScope";
import { countKinds, countProblems, filterRows, parseFilter, sortRows, toPanelRows, type OverviewFilter, type OverviewSort, type SortState } from "../../lib/overviewModel";
import { goTo, useConsoleLocation } from "../../routes/location";
import { PATHS, withQuery } from "../../routes/paths";
import { OVERVIEW_AREA_MAX, OVERVIEW_SEARCH_MAX, OVERVIEW_STATUSES, type OverviewStatus } from "../../services/overview";
import { Button } from "../ui/Button";
import { FilterSelect } from "../ui/FilterSelect";
import { Notice } from "../ui/Notice";
import { ScopeBar } from "../ui/ScopeBar";
import { SearchField } from "../ui/SearchField";
import { Segment } from "../ui/Segment";
import { EmptyState, LoadError, LoadingState, OrgErrorNotice } from "../ui/states";
import { KpiStrip } from "./KpiStrip";
import { ImportEntry } from "../import/ImportEntry";
import { NewPatientLink } from "./NewPatientLink";
import { OverviewTable } from "./OverviewTable";

/** The team and area filter stays in the address when the counter filter changes. */
const kept = (key: string): string | null => new URLSearchParams(window.location.search).get(key);
const setFilter = (filter: OverviewFilter | null) => goTo(withQuery(PATHS.home, { f: filter, team: kept("team"), area: kept("area") }), { replace: true });

/** The search text goes to the server once typing has stood still this long: each read is one audit row. */
const SEARCH_DELAY_MS = 400;

/**
 * Today's operation: counters, then the groups in the server's priority order, 100 at a time (E31, G37). Team, area,
 * status and search are the server's filters; the counter filter and the sort work on the rows that are loaded.
 */
export function OperationsView() {
  const { t } = useTranslation("console");
  const { orgId, userId, format } = useOrgScope();
  const { query } = useConsoleLocation();
  const filter = parseFilter(query.get("f"));
  const live = useLiveAlerts();
  const actions = useAlertActions(orgId, userId);
  const [sort, setSort] = useState<SortState<OverviewSort> | null>(null);
  const [status, setStatus] = useState<OverviewStatus | null>(null);
  const [searchText, setSearchText] = useState("");
  const search = useDebounced(searchText.trim().slice(0, OVERVIEW_SEARCH_MAX), SEARCH_DELAY_MS);
  const now = useNow();
  const scope = useScope();
  /* Only a team and an area this organization has are sent; the first read waits for the list that says so. */
  const isTeamsPending = useTeams(orgId).isPending;
  const isAreasPending = usePatientAreas(orgId).isPending;
  const isScopeKnown = (scope.filter.teamId === null || !isTeamsPending) && (scope.filter.area === null || !isAreasPending);
  const teamId = scope.teams.some((team) => team.id === scope.filter.teamId) ? scope.filter.teamId : null;
  const area = scope.filter.area !== null && scope.filter.area.length <= OVERVIEW_AREA_MAX && scope.areas.includes(scope.filter.area) ? scope.filter.area : null;
  const overview = useOverviewPages(orgId, { teamId, area, status, search }, isScopeKnown);
  const isScoped = teamId !== null || area !== null;
  const isNarrowed = status !== null || search !== "";
  const rows = useMemo(() => (overview.data ? toPanelRows(overview.data.rows, live.alerts ?? []) : null), [overview.data, live.alerts]);
  const counts = useMemo(() => (rows ? countKinds(rows) : null), [rows]);
  const clearServerFilters = () => {
    setStatus(null);
    setSearchText("");
    if (scope.isFiltering) scope.clear();
  };

  if (!rows && overview.error) {
    /* A refused filter is not cured by reading again: the way out is to drop the filters. */
    if (overview.error.code === "INVALID_INPUT" && (isScoped || isNarrowed)) return <OrgErrorNotice error={overview.error} action={<Button variant="outline" size="sm" onClick={clearServerFilters}>{t("overview.clearFilters")}</Button>} />;
    return <LoadError error={overview.error} onRetry={() => void overview.refetch()} />;
  }
  if (rows?.length === 0 && !isScoped && !isNarrowed && searchText === "") return <EmptyState icon={UserRound} title={t("overview.emptyTitle")} body={t("overview.emptyBody")} action={<div className="pc-actions"><NewPatientLink /><ImportEntry kind="patients" /></div>} />;

  const shown = rows ? sortRows(filterRows(rows, filter), sort) : [];
  const segment = filter === null ? "all" : filter === "problems" || filter === "consent" ? filter : null;
  const checkedAt = format.time(new Date(overview.dataUpdatedAt).toISOString());
  return (
    <div className="pc-stack">
      <KpiStrip counts={counts} onSite={rows?.filter((row) => row.openVisitCaregiver !== null).length ?? 0} active={filter} formatNumber={format.number} onToggle={(kind) => setFilter(filter === kind ? null : kind)} />
      {rows && overview.error ? <Notice tone="error" icon="offline">{t("overview.stale", { time: checkedAt })}</Notice> : null}
      {rows && overview.hasMore ? <Notice tone="info">{t("overview.partial", { count: rows.length })}</Notice> : null}
      {overview.wasRestarted ? <Notice tone="info">{t("overview.restarted")}</Notice> : null}
      <section className="pc-card pc-panel" aria-label={t("overview.caption")}>
        <div className="pc-panel__bar">
          <Segment
            label={t("overview.segment")}
            value={segment}
            options={[
              { value: "all", label: t("overview.all"), count: rows?.length },
              { value: "problems", label: t("overview.problems"), count: rows ? countProblems(rows) : undefined },
              { value: "consent", label: t("overview.consent"), count: counts?.consent },
            ]}
            onChange={(value) => setFilter(value === "all" ? null : value)}
          />
          {sort ? (
            <Button variant="ghost" size="sm" onClick={() => setSort(null)}>
              {t("overview.resetSort")}
            </Button>
          ) : null}
          <SearchField id="overview-search" label={t("overview.search")} value={searchText} onChange={setSearchText} maxLength={OVERVIEW_SEARCH_MAX} />
          <FilterSelect id="overview-status" label={t("overview.status.label")} value={status} allLabel={t("overview.status.all")} options={OVERVIEW_STATUSES.map((value) => ({ value, label: t(`overview.status.${value}`) }))} onChange={(value) => setStatus(OVERVIEW_STATUSES.find((item) => item === value) ?? null)} />
          <ScopeBar id="overview-scope" scope={scope} />
        </div>
        {!rows ? (
          <LoadingState />
        ) : shown.length > 0 ? (
          <OverviewTable rows={shown} sort={sort} onSort={setSort} actions={actions} format={format} now={now} />
        ) : rows.length === 0 && (isNarrowed || !isScoped) ? (
          <EmptyState icon={SearchX} title={t("overview.noServerMatch")} action={<Button variant="soft" size="sm" onClick={clearServerFilters}>{t("overview.clearFilters")}</Button>} />
        ) : (
          <NothingShown filter={filter} checkedAt={checkedAt} scope={rows.length === 0 ? scope : null} />
        )}
        {rows && overview.hasMore ? (
          <div className="pc-panel__more">
            <Button variant="outline" isLoading={overview.isLoadingMore} loadingLabel={t("overview.loadingMore")} onClick={() => void overview.loadMore()}>{t("overview.loadMore")}</Button>
            <p className="pc-caption pc-num" role="status">{t("overview.loaded", { count: rows.length })}</p>
          </div>
        ) : null}
        {overview.moreError ? <OrgErrorNotice error={overview.moreError} /> : null}
        {rows && shown.length > 0 ? <p className="pc-panel__foot pc-num">{t(overview.hasMore ? "overview.footPartial" : "overview.foot", { shown: shown.length, total: rows.length, time: checkedAt })}</p> : null}
      </section>
    </div>
  );
}

function NothingShown({ filter, checkedAt, scope }: { filter: OverviewFilter | null; checkedAt: string; scope: Scope | null }) {
  const { t } = useTranslation("console");
  /* Nobody passes the team and area filter: that filter is the way out, whatever the counter filter says. */
  if (scope) return <EmptyState icon={SearchX} title={t("scope.noMatch")} action={<Button variant="soft" size="sm" onClick={scope.clear}>{t("scope.clear")}</Button>} />;
  if (filter === "problems") return <EmptyState icon={Check} tone="success" title={t("overview.noProblems", { time: checkedAt })} />;
  const name = filter && t(filter === "consent" ? "overview.consent" : `overview.kpi.${filter}`);
  return (
    <EmptyState
      icon={SearchX}
      title={t("overview.noMatch", { filter: name })}
      action={
        <Button variant="soft" size="sm" onClick={() => setFilter(null)}>
          {t("overview.clearFilters")}
        </Button>
      }
    />
  );
}
