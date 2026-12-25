import { Check, SearchX, UserRound } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLiveAlerts } from "../../hooks/liveContext";
import { useAlertActions } from "../../hooks/useAlertActions";
import { useGroupOverview } from "../../hooks/useGroupOverview";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useScope, type Scope } from "../../hooks/useScope";
import { countKinds, countProblems, filterRows, parseFilter, sortRows, toPanelRows, type OverviewFilter, type OverviewSort, type SortState } from "../../lib/overviewModel";
import { goTo, useConsoleLocation } from "../../routes/location";
import { PATHS, withQuery } from "../../routes/paths";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { ScopeBar } from "../ui/ScopeBar";
import { Segment } from "../ui/Segment";
import { EmptyState, LoadError, LoadingState } from "../ui/states";
import { KpiStrip } from "./KpiStrip";
import { NewPatientLink } from "./NewPatientLink";
import { OverviewTable } from "./OverviewTable";

/** The team and area filter stays in the address when the counter filter changes. */
const kept = (key: string): string | null => new URLSearchParams(window.location.search).get(key);
const setFilter = (filter: OverviewFilter | null) => goTo(withQuery(PATHS.home, { f: filter, team: kept("team"), area: kept("area") }), { replace: true });

/** Today's operation: counters, then every group in priority order (E31). */
export function OperationsView() {
  const { t } = useTranslation("console");
  const { orgId, userId, format } = useOrgScope();
  const { query } = useConsoleLocation();
  const filter = parseFilter(query.get("f"));
  const overview = useGroupOverview(orgId);
  const live = useLiveAlerts();
  const actions = useAlertActions(orgId, userId);
  const [sort, setSort] = useState<SortState<OverviewSort> | null>(null);
  const now = useNow();
  const scope = useScope();
  const { matchesPatient } = scope;
  const all = useMemo(() => (overview.data ? toPanelRows(overview.data.rows, live.alerts ?? []) : null), [overview.data, live.alerts]);
  /* Counters and table speak about the same patients: the ones the team and area filter lets through. */
  const rows = useMemo(() => all?.filter((row) => matchesPatient(row.orgPatientId)) ?? null, [all, matchesPatient]);
  const counts = useMemo(() => (rows ? countKinds(rows) : null), [rows]);

  if (!all && overview.error) return <LoadError error={overview.error} onRetry={() => void overview.refetch()} />;
  if (all?.length === 0) return <EmptyState icon={UserRound} title={t("overview.emptyTitle")} body={t("overview.emptyBody")} action={<NewPatientLink />} />;

  const shown = rows ? sortRows(filterRows(rows, filter), sort) : [];
  const segment = filter === null ? "all" : filter === "problems" || filter === "consent" ? filter : null;
  const checkedAt = format.time(new Date(overview.dataUpdatedAt).toISOString());
  return (
    <div className="pc-stack">
      <KpiStrip counts={counts} onSite={rows?.filter((row) => row.openVisitCaregiver !== null).length ?? 0} active={filter} formatNumber={format.number} onToggle={(kind) => setFilter(filter === kind ? null : kind)} />
      {rows && overview.error ? <Notice tone="error" icon="offline">{t("overview.stale", { time: checkedAt })}</Notice> : null}
      {overview.data?.isCapped ? <Notice tone="info">{t("overview.capped", { count: overview.data.rows.length })}</Notice> : null}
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
          <ScopeBar id="overview-scope" scope={scope} />
        </div>
        {!rows ? <LoadingState /> : shown.length > 0 ? <OverviewTable rows={shown} sort={sort} onSort={setSort} actions={actions} format={format} now={now} /> : <NothingShown filter={filter} checkedAt={checkedAt} scope={rows?.length === 0 ? scope : null} />}
        {rows && shown.length > 0 ? <p className="pc-panel__foot pc-num">{t("overview.foot", { shown: shown.length, total: rows.length, time: checkedAt })}</p> : null}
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
