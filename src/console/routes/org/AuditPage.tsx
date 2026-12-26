import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Download, ScrollText } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AuditTable } from "../../components/audit/AuditTable";
import { DeliveryLog } from "../../components/notify/DeliveryLog";
import { ChainBadge } from "../../components/audit/ChainBadge";
import { Button } from "../../components/ui/Button";
import { CsvDialog } from "../../components/ui/CsvDialog";
import { RangeFilter } from "../../components/ui/RangeFilter";
import { Segment } from "../../components/ui/Segment";
import { SelectField } from "../../components/ui/SelectField";
import { EmptyState, LoadError, LoadingState } from "../../components/ui/states";
import { showFlash } from "../../hooks/flash";
import { usePatients, useStaff } from "../../hooks/orgQueries";
import { keys } from "../../hooks/queryKeys";
import { useAuditText } from "../../hooks/useAuditText";
import { useDayRange } from "../../hooks/useDayRange";
import { useFacilityMode } from "../../hooks/facility/useFacilityMode";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useStaffNames } from "../../hooks/useStaffNames";
import { toCsv, type CsvSeparator } from "../../lib/csv";
import { rangeSpan } from "../../lib/dateRange";
import { downloadCsv } from "../../lib/download";
import { localDay } from "../../lib/format";
import { fetchAuditAll, fetchAuditPage, type AuditFilter, type AuditPage as Page } from "../../services/audit";
import { verifyChain } from "../../services/auditChain";
import { MAX_ROWS, orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { logExport } from "../../services/exportAudit";
import { AUDIT_ACTIONS, isFacilityAuditAction, type AuditAction, type AuditEntry, type ChainResult } from "../../types/org";
import { goTo, useConsoleLocation } from "../location";
import { PATHS, withQuery } from "../paths";

type AuditView = "log" | "deliveries";

/** `/console/audit` (E41, owner and manager): the access log, and with `?view=deliveries` everything the rules sent (G23). */
export function AuditPage() {
  const { t } = useTranslation("console");
  const { query } = useConsoleLocation();
  const view: AuditView = query.get("view") === "deliveries" ? "deliveries" : "log";
  return (
    <div className="pc-stack">
      <Segment<AuditView>
        label={t("notify.all.viewLabel")}
        value={view}
        options={[{ value: "log", label: t("notify.all.viewLog") }, { value: "deliveries", label: t("notify.all.title") }]}
        onChange={(next) => goTo(withQuery(PATHS.audit, { view: next === "deliveries" ? next : null }))}
      />
      {view === "deliveries" ? <DeliveryLog /> : <AuditLog />}
    </div>
  );
}

/** Reading the log writes no row; exporting it does. */
function AuditLog() {
  const { t, i18n } = useTranslation("console");
  const { orgId, timeZone, format } = useOrgScope();
  const names = useStaffNames();
  const staff = useStaff(orgId);
  const patients = usePatients(orgId);
  const range = useDayRange(localDay(useNow(), timeZone), "thisMonth");
  const [actor, setActor] = useState("");
  const [patient, setPatient] = useState("");
  const [action, setAction] = useState<AuditAction | "">("");
  /* The care home actions are offered only to an organisation in facility mode; every row is translated either way. */
  const { isOn: isFacility } = useFacilityMode();
  const [broken, setBroken] = useState<number | null>(null);
  const [isCsvOpen, setIsCsvOpen] = useState(false);

  const span = rangeSpan(range.range, timeZone);
  const isFiltered = actor !== "" || patient !== "" || action !== "" || !range.isInitial;
  /* Looking at a broken record lifts every filter: the record may lie anywhere in the chain. */
  const filter: AuditFilter = broken === null ? { actorUserId: actor || null, orgPatientId: patient || null, action: action || null, ...span } : { actorUserId: null, orgPatientId: null, action: null, fromIso: null, toIso: null };
  const log = useInfiniteQuery<Page, OrgError, { pages: Page[] }, readonly unknown[], number | null>({
    queryKey: keys.audit(orgId, { ...filter, broken }),
    queryFn: ({ pageParam }) => orThrow(fetchAuditPage(orgId, filter, pageParam)),
    initialPageParam: broken === null ? null : broken + 1,
    getNextPageParam: (page) => page.nextBefore,
  });
  const chain = useQuery<ChainResult, OrgError>({ queryKey: keys.chain(orgId), queryFn: () => orThrow(verifyChain(orgId)), staleTime: Infinity, retry: false });
  const entries = log.data?.pages.flatMap((page) => page.rows) ?? [];

  const stamp = useMemo(() => new Intl.DateTimeFormat(i18n.language, { timeZone, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }), [i18n.language, timeZone]);
  const stampOf = (iso: string) => stamp.format(new Date(iso));
  const actorOf = (entry: AuditEntry) => (entry.actorUserId === null || entry.actorRole === "system" ? t("audit.system") : entry.actorRole === "family" ? t("audit.family") : names.byUser(entry.actorUserId));
  const actionOf = (entry: AuditEntry) => (entry.action ? t(`audit.action.${entry.action}`) : entry.rawAction);
  const patientOf = (entry: AuditEntry) => (entry.orgPatientId ? (patients.data?.find((item) => item.id === entry.orgPatientId)?.displayName ?? t("schedule.unknownPatient")) : null);
  const clear = () => {
    setActor("");
    setPatient("");
    setAction("");
    setBroken(null);
    range.reset();
  };
  const memberOf = (memberId: string) => {
    const member = staff.data?.find((item) => item.memberId === memberId);
    return member ? names.label(member) : null;
  };
  const text = useAuditText(stampOf, memberOf);
  const hasMobile = action === "view_mobile" || entries.some((entry) => entry.action === "view_mobile");
  const exportCsv = async (separator: CsvSeparator) => {
    const all = await fetchAuditAll(orgId, filter);
    if (!all.ok) return all;
    const logged = await logExport(orgId, "audit", all.data.length);
    if (!logged.ok) return logged;
    /* A file is read by other people: "you" would name the wrong person there. */
    const fullName = (entry: AuditEntry) => {
      const member = staff.data?.find((item) => item.userId === entry.actorUserId);
      return member ? names.label(member) : actorOf(entry);
    };
    /* The file travels without the page's explanation, so each reported row carries it. */
    const evidenceOf = (entry: AuditEntry) => {
      const evidence = text.evidence(entry);
      return evidence ? t(`audit.csvEvidence.${evidence}`) : null;
    };
    const header = ["record", "time", "actor", "action", "patient", "evidence", "detail"].map((id) => t(`audit.col.${id}`));
    const lines = all.data.map((entry) => [entry.id, stampOf(entry.occurredAt), fullName(entry), actionOf(entry), patientOf(entry), evidenceOf(entry), text.details(entry, true).map(([key, value]) => `${key}: ${value}`).join(" · ")]);
    downloadCsv(`premuri-${t("audit.file")}-${range.range.from}-${range.range.to}.csv`, toCsv(header, lines, separator));
    showFlash(t(all.data.length >= MAX_ROWS ? "audit.csvCapped" : "csv.done"));
    return logged;
  };

  const body = () => {
    if (!log.data) return log.error ? <LoadError error={log.error} onRetry={() => void log.refetch()} /> : <LoadingState />;
    if (entries.length === 0) return <EmptyState icon={ScrollText} title={t(isFiltered ? "audit.noMatch" : "audit.empty")} body={isFiltered ? undefined : t("audit.emptyBody")} action={isFiltered ? <button type="button" className="pc-link" onClick={clear}>{t("visits.clear")}</button> : undefined} />;
    return <AuditTable entries={entries} brokenId={broken} stampOf={stampOf} number={format.number} actorOf={actorOf} actionOf={actionOf} patientOf={patientOf} text={text} />;
  };

  return (
    <div className="pc-stack">
      <ChainBadge result={chain.data} error={chain.error} isChecking={chain.isFetching} checkedAt={chain.dataUpdatedAt} format={format} onCheck={() => void chain.refetch()} onShowBroken={setBroken} />
      <section className="pc-card pc-panel" aria-label={t("menu.items.audit")}>
        <div className="pc-panel__bar pc-fields-row">
          <RangeFilter id="audit" state={range} />
          <SelectField id="audit-actor" label={t("audit.col.actor")} value={actor} options={[{ value: "", label: t("audit.allActors") }, ...(staff.data ?? []).map((member) => ({ value: member.userId, label: names.label(member) }))]} onChange={setActor} />
          <SelectField id="audit-patient" label={t("audit.col.patient")} value={patient} options={[{ value: "", label: t("visits.allPatients") }, ...(patients.data ?? []).map((item) => ({ value: item.id, label: item.displayName }))]} onChange={setPatient} />
          <SelectField<AuditAction | ""> id="audit-action" label={t("audit.col.action")} value={action} options={[{ value: "", label: t("audit.allActions") }, ...AUDIT_ACTIONS.filter((value) => isFacility || !isFacilityAuditAction(value)).map((value) => ({ value, label: t(`audit.action.${value}`) }))]} onChange={setAction} />
          {isFiltered || broken !== null ? <Button variant="ghost" onClick={clear}>{t("visits.clear")}</Button> : null}
          <Button className="pc-push-end" variant="outline" disabled={entries.length === 0} onClick={() => setIsCsvOpen(true)}>
            <Download size={16} aria-hidden="true" />
            {t("csv.open")}
          </Button>
        </div>
        {broken === null ? null : <p className="pc-panel__bar" role="status">{t("audit.showingBroken", { id: format.number(broken) })}</p>}
        {hasMobile ? <p className="pc-panel__bar pc-caption">{t("audit.mobileNote")}</p> : null}
        {body()}
        {/* Older records that did not arrive: the rows on the screen stay, and the page says that they are not all. */}
        {log.data && log.isFetchNextPageError && log.error ? <div className="pc-panel__bar"><LoadError error={log.error} onRetry={() => void log.fetchNextPage()} /></div> : null}
        {log.data ? (
          <div className="pc-panel__foot pc-pagebar">
            <p className="pc-num" role="status">{t("audit.shown", { count: entries.length })}</p>
            {log.hasNextPage ? <Button variant="outline" size="sm" isLoading={log.isFetchingNextPage} onClick={() => void log.fetchNextPage()}>{t("audit.older")}</Button> : null}
          </div>
        ) : null}
      </section>
      {isCsvOpen ? <CsvDialog title={t("audit.csvTitle")} summary={t("audit.csvSummary")} onExport={exportCsv} onClose={() => setIsCsvOpen(false)} /> : null}
    </div>
  );
}
