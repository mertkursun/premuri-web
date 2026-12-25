import { useQueryClient } from "@tanstack/react-query";
import { Scale } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AbsenceDialog } from "../../components/load/AbsenceDialog";
import { LoadExport } from "../../components/load/LoadExport";
import { LoadPanel } from "../../components/load/LoadPanel";
import { LoadTable } from "../../components/load/LoadTable";
import { LoadThresholds } from "../../components/load/LoadThresholds";
import { ThresholdCard } from "../../components/load/ThresholdCard";
import { Button } from "../../components/ui/Button";
import { DetailPanel } from "../../components/ui/DetailPanel";
import { FilterChip } from "../../components/ui/FilterChip";
import { FilterSelect } from "../../components/ui/FilterSelect";
import { Notice } from "../../components/ui/Notice";
import { Segment } from "../../components/ui/Segment";
import { EmptyState, LoadError, LoadingState } from "../../components/ui/states";
import { useStaffLoad } from "../../hooks/orgQueries";
import { keys } from "../../hooks/queryKeys";
import { useNow } from "../../hooks/useNow";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useScope } from "../../hooks/useScope";
import { useStaffNames } from "../../hooks/useStaffNames";
import { localDay } from "../../lib/format";
import { filterLoad, LOAD_RANGES, loadRange, loadSummary, sortLoad, type LoadRange, type LoadSort } from "../../lib/loadModel";
import { nextSort, type SortState } from "../../lib/overviewModel";
import type { OrgResult } from "../../services/orgSession";
import { clearAbsence, saveLoadSettings, setAbsence } from "../../services/staffLoad";
import type { LoadRow } from "../../types/load";
import { goTo, useConsoleLocation } from "../location";
import { PATHS, withQuery } from "../paths";

type OpenDialog = { kind: "thresholds" } | { kind: "absence"; row: LoadRow };
const rowOf = (memberId: string | undefined): HTMLElement | null => (memberId ? document.querySelector<HTMLElement>(`[data-member="${CSS.escape(memberId)}"]`) : null);

/** `/console/staff/load` (gap plan G15, owner and manager): who carries how much work in a range. Workload, never a rating of a person. */
export function StaffLoadPage() {
  const { t } = useTranslation("console");
  const { orgId, timeZone, format } = useOrgScope();
  const { query } = useConsoleLocation();
  const scope = useScope();
  const names = useStaffNames();
  const today = localDay(useNow(), timeZone);
  const [range, setRange] = useState<LoadRange>("week");
  const [isAboveOnly, setIsAboveOnly] = useState(false);
  const [sort, setSort] = useState<SortState<LoadSort> | null>(null);
  const [open, setOpen] = useState<OpenDialog | null>(null);
  const { from, to } = loadRange(range, today);
  const load = useStaffLoad(orgId, from, to);
  const clearing = useOrgAction();
  const teamId = scope.filter.teamId;
  const hrefOf = (memberId: string | null): string => withQuery(PATHS.staffLoad, { team: teamId, member: memberId });
  const select = (memberId: string | null) => goTo(hrefOf(memberId), { replace: true });
  const nameOf = (row: LoadRow): string => row.fullName ?? names.byMember(row.memberId);
  const client = useQueryClient();
  const refresh = [keys.allStaffLoad(orgId), keys.settingsChanges(orgId)];
  /** The dialogs close on success; the table then reads the range again. */
  const saveAndRefresh = async <T,>(action: () => Promise<OrgResult<T>>): Promise<OrgResult<T>> => {
    const result = await action();
    if (result.ok) refresh.forEach((queryKey) => void client.invalidateQueries({ queryKey }));
    return result;
  };

  const data = load.data;
  const inTeam = data ? filterLoad(data.rows, { teamId, isAboveOnly: false }) : [];
  const shown = sortLoad(filterLoad(inTeam, { teamId: null, isAboveOnly }), sort);
  const summary = loadSummary(inTeam);
  const selected = data?.rows.find((row) => row.memberId === query.get("member")) ?? null;

  return (
    <div className="pc-stack pc-load">
      <div className="pc-pagebar">
        <div className="pc-filters pc-load__filters">
          <Segment label={t("load.range.label")} value={range} options={LOAD_RANGES.map((value) => ({ value, label: t(`load.range.${value}`) }))} onChange={setRange} />
          {scope.teams.length > 0 ? (
            <FilterSelect id="load-team" label={t("scope.team")} value={teamId} allLabel={t("scope.allTeams")} options={scope.teams.map((team) => ({ value: team.id, label: team.name }))} onChange={(next) => scope.set({ teamId: next })} />
          ) : null}
          <FilterChip isOn={isAboveOnly} onChange={setIsAboveOnly}>{t("load.aboveOnly")}</FilterChip>
        </div>
        <p className="pc-caption pc-num pc-load__count" role="status">
          {data ? t("load.count", { from: format.day(data.from), to: format.day(data.to), count: shown.length }) : null}
        </p>
        {data ? <LoadExport rows={shown} nameOf={nameOf} from={data.from} to={data.to} /> : null}
      </div>
      {data?.isTruncated ? <Notice tone="info">{t("load.truncated", { count: data.rows.length })}</Notice> : null}
      {data && summary.above > 0 ? (
        <Notice tone="info">
          {t("load.summary.above", { count: summary.above })}
          {summary.low > 0 ? ` ${t("load.summary.low", { count: summary.low })}` : ""}
        </Notice>
      ) : null}
      {!data ? (
        load.error ? <LoadError error={load.error} onRetry={() => void load.refetch()} /> : <LoadingState />
      ) : data.rows.length === 0 ? (
        <EmptyState icon={Scale} title={t("load.emptyTitle")} body={t("load.emptyBody")} />
      ) : (
        <div className="pc-split" data-open={selected !== null || undefined}>
          <section className="pc-card pc-panel" aria-label={t("menu.items.staffLoad")}>
            {shown.length > 0 ? (
              <LoadTable rows={shown} nameOf={nameOf} selectedId={selected?.memberId ?? null} hrefOf={hrefOf} onOpen={select} sort={sort} onSort={(id) => setSort(nextSort(sort, id))} />
            ) : (
              <EmptyState
                icon={Scale}
                title={t(isAboveOnly ? "load.noneAbove" : "scope.noMatch")}
                action={<Button variant="outline" onClick={() => (isAboveOnly ? setIsAboveOnly(false) : scope.clear())}>{t(isAboveOnly ? "load.clearAbove" : "scope.clear")}</Button>}
              />
            )}
          </section>
          <DetailPanel isOpen={selected !== null} label={t("load.detail")} onClose={() => select(null)} returnFocus={() => rowOf(selected?.memberId)}>
            {(close) =>
              selected ? (
                <LoadPanel
                  key={selected.memberId}
                  row={selected}
                  name={nameOf(selected)}
                  hasShifts={data.hasShifts}
                  isClearing={clearing.isPending}
                  error={clearing.error}
                  onMarkAway={() => setOpen({ kind: "absence", row: selected })}
                  onClearAway={() => {
                    const absence = selected.absence;
                    if (absence) void clearing.run(() => clearAbsence(absence.id), refresh);
                  }}
                  onClose={close}
                />
              ) : null
            }
          </DetailPanel>
        </div>
      )}
      {data ? <ThresholdCard settings={data.settings} hasShifts={data.hasShifts} onEdit={() => setOpen({ kind: "thresholds" })} /> : null}
      {open?.kind === "thresholds" && data ? <LoadThresholds current={data.settings} onClose={() => setOpen(null)} onSave={(value) => saveAndRefresh(() => saveLoadSettings(orgId, value))} /> : null}
      {open?.kind === "absence" && data ? (
        <AbsenceDialog memberName={nameOf(open.row)} today={data.today} onClose={() => setOpen(null)} onSave={(startsOn, endsOn) => saveAndRefresh(() => setAbsence(open.row.memberId, startsOn, endsOn))} />
      ) : null}
    </div>
  );
}
