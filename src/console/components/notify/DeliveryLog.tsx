import { useInfiniteQuery } from "@tanstack/react-query";
import { CircleAlert, MailX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { keys } from "../../hooks/queryKeys";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useStaffNames } from "../../hooks/useStaffNames";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchOrgDeliveriesPage } from "../../services/notifications";
import type { OrgDelivery, OrgDeliveryPage } from "../../types/notify";
import { Button } from "../ui/Button";
import { DataTable, type Column } from "../ui/DataTable";
import { EmptyState, LoadError, LoadingState } from "../ui/states";
import { Tag } from "../ui/Tag";

/**
 * "All deliveries" on the audit page (gap plan G23): what the notification rules sent to anybody in the organization.
 * Read-only, 50 rows a page. A row is what the table holds: a kind, a count, a step, a channel, a person and a result;
 * no patient, no medicine, no note.
 */
export function DeliveryLog() {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const names = useStaffNames();
  const log = useInfiniteQuery<OrgDeliveryPage, OrgError, { pages: OrgDeliveryPage[] }, readonly unknown[], number>({
    queryKey: keys.orgDeliveries(orgId),
    queryFn: ({ pageParam }) => orThrow(fetchOrgDeliveriesPage(orgId, pageParam)),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextFrom,
  });
  const rows = log.data?.pages.flatMap((page) => page.rows) ?? [];

  const columns: Column<OrgDelivery>[] = [
    { id: "time", header: t("notify.all.col.time"), render: (row) => <span className="pc-num">{format.dayTime(row.sentAt)}</span> },
    { id: "kind", header: t("notify.all.col.kind"), isRowHeader: true, render: (row) => <Tag>{t(`notify.kind.${row.kind}`)}</Tag> },
    { id: "summary", header: t("notify.all.col.summary"), render: (row) => t(`notify.center.summary.${row.kind}`, { count: row.alertCount }) },
    { id: "recipient", header: t("notify.all.col.recipient"), render: (row) => names.byUser(row.userId) },
    { id: "way", header: t("notify.all.col.way"), render: (row) => t("notify.all.way", { step: row.step, channel: t(`notify.channel.${row.channel}`) }) },
    { id: "status", header: t("notify.all.col.status"), render: (row) => <DeliveryStatusCell status={row.status} /> },
  ];

  const body = () => {
    if (!log.data) return log.error ? <LoadError error={log.error} onRetry={() => void log.refetch()} /> : <LoadingState />;
    if (rows.length === 0) return <EmptyState icon={MailX} title={t("notify.all.emptyTitle")} body={t("notify.all.emptyBody")} />;
    return <DataTable caption={t("notify.all.title")} columns={columns} rows={rows} rowKey={(row) => row.id} />;
  };

  return (
    <section className="pc-card pc-panel" aria-label={t("notify.all.title")}>
      <p className="pc-panel__bar pc-caption">{t("notify.all.lead")}</p>
      {body()}
      {log.data ? (
        <div className="pc-panel__foot pc-pagebar">
          <p className="pc-num" role="status">{t("notify.all.shown", { count: rows.length })}</p>
          {log.hasNextPage ? <Button variant="outline" size="sm" isLoading={log.isFetchingNextPage} onClick={() => void log.fetchNextPage()}>{t("notify.all.older")}</Button> : null}
        </div>
      ) : null}
      {log.data && log.isFetchNextPageError && log.error ? <LoadError error={log.error} onRetry={() => void log.fetchNextPage()} /> : null}
    </section>
  );
}

/** The result in words, never by colour alone. */
function DeliveryStatusCell({ status }: { status: OrgDelivery["status"] }) {
  const { t } = useTranslation("console");
  if (status === "sent") return <>{t("notify.all.sent")}</>;
  if (status === "skipped_quiet") return <span className="pc-caption">{t("notify.center.status.skipped_quiet")}</span>;
  return (
    <span className="pc-delivery__failed">
      <CircleAlert size={14} aria-hidden="true" />
      {t("notify.center.status.failed")}
    </span>
  );
}
