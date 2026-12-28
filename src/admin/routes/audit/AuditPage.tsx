import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { Empty, Loading } from "../../components/states";
import { AdminApiError, type AdminCall } from "../../services/call";
import { AuditTable } from "./AuditTable";
import { AUDIT_ACTIONS, auditNameKey, type AuditChain, type AuditFilters, type AuditPageData } from "./model";

const NO_FILTERS: AuditFilters = { action: "", from: "", to: "" };
const errorKey = (error: unknown) => (error instanceof AdminApiError && error.code === "NETWORK" ? "error.network" : "error.generic");

const toInput = (filters: AuditFilters, beforeId: number | null) =>
  Object.fromEntries(Object.entries({ ...filters, beforeId }).filter(([, value]) => value !== "" && value !== null));

export function AuditPage({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const [filters, setFilters] = useState(NO_FILTERS);
  const log = useInfiniteQuery({
    queryKey: ["audit", filters],
    queryFn: ({ pageParam }) => call<AuditPageData>({ action: "audit.list", input: toInput(filters, pageParam) }),
    initialPageParam: null as number | null,
    getNextPageParam: (page) => page.nextBeforeId,
  });
  const chain = useMutation({ mutationFn: () => call<AuditChain>({ action: "audit.verify" }) });
  const entries = log.data?.pages.flatMap((page) => page.entries) ?? [];
  const isFiltered = Object.values(filters).some((value) => value !== "");
  const change = (patch: Partial<AuditFilters>) => setFilters((current) => ({ ...current, ...patch }));
  const retry = <Button variant="outline" size="sm" onClick={() => void log.refetch()}>{t("common.retry")}</Button>;

  const body = () => {
    if (log.isPending) return <Loading />;
    if (!log.data) return <Notice tone="error" action={retry}>{t(errorKey(log.error))}</Notice>;
    if (entries.length === 0) return <Empty title={t(isFiltered ? "audit.noMatch" : "audit.empty")} />;
    return <AuditTable entries={entries} />;
  };

  return (
    <div className="pc-stack">
      {chain.data ? (
        <Notice tone={chain.data.ok ? "success" : "error"}>
          {chain.data.ok ? t("audit.chainOk", { count: chain.data.checked }) : t("audit.chainBroken", { id: chain.data.brokenId })}
        </Notice>
      ) : null}
      {chain.error ? <Notice tone="error">{t(errorKey(chain.error))}</Notice> : null}
      <section className="pc-card pc-panel" aria-label={t("audit.title")}>
        <div className="pc-panel__bar pc-fields-row" role="group" aria-label={t("audit.filters")}>
          <div className="pc-field">
            <label className="pc-field__label" htmlFor="audit-action">{t("audit.action")}</label>
            <div className="pc-field__frame">
              <select id="audit-action" className="pc-field__input" value={filters.action} onChange={(event) => change({ action: event.target.value })}>
                <option value="">{t("audit.allActions")}</option>
                {AUDIT_ACTIONS.map((action) => <option key={action} value={action}>{t(auditNameKey(action))}</option>)}
              </select>
            </div>
          </div>
          <TextField id="audit-from" type="date" label={t("audit.from")} value={filters.from} onChange={(event) => change({ from: event.target.value })} />
          <TextField id="audit-to" type="date" label={t("audit.to")} value={filters.to} onChange={(event) => change({ to: event.target.value })} />
          {isFiltered ? <Button variant="ghost" onClick={() => setFilters(NO_FILTERS)}>{t("audit.clear")}</Button> : null}
          <Button className="pc-push-end" variant="outline" isLoading={chain.isPending} onClick={() => chain.mutate()}>{t("audit.verify")}</Button>
        </div>
        {body()}
        {log.isFetchNextPageError ? <div className="pc-panel__bar"><Notice tone="error">{t(errorKey(log.error))}</Notice></div> : null}
        {entries.length > 0 ? (
          <div className="pc-panel__foot pc-pagebar">
            <p className="pc-num" role="status">{t("audit.shown", { count: entries.length })}</p>
            {log.hasNextPage ? <Button variant="outline" size="sm" isLoading={log.isFetchingNextPage} onClick={() => void log.fetchNextPage()}>{t("audit.older")}</Button> : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}
