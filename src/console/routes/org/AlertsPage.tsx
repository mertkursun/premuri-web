import { BellRing, Siren } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertDetail } from "../../components/alerts/AlertDetail";
import { AlertFeed } from "../../components/alerts/AlertFeed";
import { NotifyButton } from "../../components/alerts/NotifyButton";
import { DetailPanel } from "../../components/ui/DetailPanel";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { Segment } from "../../components/ui/Segment";
import { EmptyState, LoadError, LoadingState } from "../../components/ui/states";
import { useLiveAlerts } from "../../hooks/liveContext";
import { useResolvedToday } from "../../hooks/orgQueries";
import { useAlertActions } from "../../hooks/useAlertActions";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useStaffNames } from "../../hooks/useStaffNames";
import { countByStatus, unseenAlerts, alertsIn, visibleAlerts } from "../../lib/alertsModel";
import { alertNameKey } from "../../lib/overviewModel";
import { ALERT_KINDS, isFacilityAlertKind, type OrgAlert, type OrgAlertKind, type OrgAlertStatus } from "../../types/org";
import { AlertFilterBar } from "../../components/briefing/AlertFilterBar";
import { useAlertFilter } from "../../hooks/useAlertFilter";
import { AI_NS } from "../../i18n/ns";
import { goTo, useConsoleLocation } from "../location";
import { PATHS, withQuery } from "../paths";

const NONE: ReadonlySet<string> = new Set();
/** The row that opens an alert; null once the alert has moved to another list. */
const openerOf = (id: string | undefined): HTMLElement | null => (id ? document.querySelector<HTMLElement>(`[data-alert="${CSS.escape(id)}"]`) : null);
const idsOf = (alerts: readonly OrgAlert[]): ReadonlySet<string> => new Set(alerts.map((alert) => alert.id));

/** Which alerts the list already holds. New ones wait behind the banner until "Show" (DESIGN-CONSOLE §13.7). */
function useKnownAlerts(alerts: readonly OrgAlert[] | undefined) {
  const [known, setKnown] = useState<ReadonlySet<string> | null>(null);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(NONE);
  if (known === null && alerts) setKnown(idsOf(alerts));
  const unseen = alerts && known ? unseenAlerts(alerts, known) : [];
  const show = () => {
    setFresh(idsOf(unseen));
    setKnown(new Set([...(known ?? []), ...unseen.map((alert) => alert.id)]));
  };
  return { known: known ?? NONE, fresh, unseen, show };
}

/** `/console/alerts` (E32). */
export function AlertsPage() {
  const { t } = useTranslation("console");
  const { t: ai } = useTranslation(AI_NS);
  const { orgId, timeZone, userId, format } = useOrgScope();
  const { query } = useConsoleLocation();
  const live = useLiveAlerts();
  const [status, setStatus] = useState<OrgAlertStatus>("open");
  const [kind, setKind] = useState<OrgAlertKind | null>(null);
  const resolved = useResolvedToday(orgId, timeZone, true);
  const actions = useAlertActions(orgId, userId);
  const names = useStaffNames();
  const now = useNow();
  const { known, fresh, unseen, show } = useKnownAlerts(live.alerts);
  const alerts = useMemo(() => [...(live.alerts ?? []).filter((alert) => alert.status !== "resolved"), ...(resolved.data ?? [])], [live.alerts, resolved.data]);
  const filter = useAlertFilter(query);
  const shown = filter ? alertsIn(alerts, filter.ids ?? new Set()) : visibleAlerts(alerts, { status, kind }, known);
  const select = (id: string | null) => goTo(withQuery(PATHS.alerts, { section: query.get("section"), facility: query.get("facility"), code: query.get("code"), id }), { replace: true });
  const clearFilter = () => goTo(PATHS.alerts, { replace: true });
  const selected = alerts.find((alert) => alert.id === query.get("id")) ?? null;
  const source = status === "resolved" && !filter ? { data: resolved.data, error: resolved.error, refetch: () => void resolved.refetch() } : { data: live.alerts, error: live.error, refetch: live.refetch };

  return (
    <div className="pc-stack">
      <div className="pc-pagebar">
        {filter ? <AlertFilterBar filter={filter} onClear={clearFilter} /> : (
          <Segment
            label={t("alerts.segment")}
            value={status}
            options={[
              { value: "open", label: t("alerts.open"), count: live.alerts && countByStatus(live.alerts, "open") },
              { value: "acknowledged", label: t("alerts.acknowledged"), count: live.alerts && countByStatus(live.alerts, "acknowledged") },
              { value: "resolved", label: t("alerts.resolved"), count: resolved.data?.length },
            ]}
            onChange={setStatus}
          />
        )}
        <NotifyButton />
      </div>
      {filter ? null : <KindFilter value={kind} present={alerts} onChange={setKind} />}
      {live.recovered === null ? null : (
        <Notice tone="success" action={<button type="button" className="pc-link" onClick={live.dismissRecovered}>{t("common.close")}</button>}>
          {t("live.recovered", { count: live.recovered })}
        </Notice>
      )}
      <div className="pc-split" data-open={selected !== null || undefined}>
        <section className="pc-card pc-panel" aria-label={filter ? ai("briefing.filter.title") : t(`alerts.${status}`)}>
          <div role="status">{unseen.length > 0 ? <NewItems count={unseen.length} onShow={() => { setStatus("open"); setKind(null); show(); if (filter) clearFilter(); }} /> : null}</div>
          {source.data && source.error ? <Notice tone="error" icon="offline">{t("alerts.stale")}</Notice> : null}
          {filter?.isStale ? <Notice tone="error" icon="offline">{t("alerts.stale")}</Notice> : null}
          {filter?.hasFailed ? (
            <Notice tone="error" action={<Button variant="outline" size="sm" onClick={filter.retry}>{t("common.retry")}</Button>}>{ai("briefing.filter.error")}</Notice>
          ) : !source.data && source.error ? (
            <LoadError error={source.error} onRetry={source.refetch} />
          ) : !source.data || (filter && filter.ids === null) ? (
            <LoadingState />
          ) : shown.length === 0 && filter ? (
            <EmptyState icon={Siren} tone="success" title={ai("briefing.filter.empty")} />
          ) : shown.length === 0 ? (
            <EmptyState icon={Siren} tone={kind ? "plain" : "success"} title={kind ? t("alerts.noMatch", { kind: t(alertNameKey(kind)) }) : t(`alerts.empty.${status}`)} action={kind ? <Button variant="soft" size="sm" onClick={() => setKind(null)}>{t("overview.clearFilters")}</Button> : undefined} />
          ) : (
            <AlertFeed key={filter ? `${filter.section}-${filter.code}` : `${status}-${kind}`} alerts={shown} selectedId={selected?.id ?? null} newIds={fresh} actions={actions} format={format} now={now} nameOf={names.byUser} onSelect={select} />
          )}
        </section>
        <DetailPanel isOpen={selected !== null} label={t("alerts.detail")} onClose={() => select(null)} returnFocus={() => openerOf(selected?.id)}>
          {(close) => (selected ? <AlertDetail key={selected.id} alert={selected} actions={actions} now={now} nameOf={names.byUser} onClose={close} /> : null)}
        </DetailPanel>
      </div>
    </div>
  );
}

function NewItems({ count, onShow }: { count: number; onShow: () => void }) {
  const { t } = useTranslation("console");
  return (
    <div className="pc-newitems">
      <BellRing size={18} aria-hidden="true" />
      <p className="pc-num">{t("alerts.arrived", { count })}</p>
      <Button variant="outline" size="sm" onClick={onShow}>
        {t("alerts.show")}
      </Button>
    </div>
  );
}

/** The home care kinds always; a care home kind only while the list holds such an alert (or it is the chosen one). */
function KindFilter({ value, present, onChange }: { value: OrgAlertKind | null; present: readonly OrgAlert[]; onChange: (kind: OrgAlertKind | null) => void }) {
  const { t } = useTranslation("console");
  const kinds = ALERT_KINDS.filter((kind) => !isFacilityAlertKind(kind) || kind === value || present.some((alert) => alert.kind === kind));
  return (
    <div className="pc-filters" role="group" aria-label={t("alerts.kinds")}>
      <button type="button" className="pc-filter" aria-pressed={value === null} onClick={() => onChange(null)}>
        {t("alerts.allKinds")}
      </button>
      {kinds.map((kind) => (
        <button key={kind} type="button" className="pc-filter" aria-pressed={value === kind} onClick={() => onChange(value === kind ? null : kind)}>
          {t(alertNameKey(kind))}
        </button>
      ))}
    </div>
  );
}
