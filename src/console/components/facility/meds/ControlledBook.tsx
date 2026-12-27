import { BookOpen, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useControlledBook } from "../../../hooks/facility/medQueries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import type { BookEntry, ControlledCount, ControlledMed } from "../../../types/facilityMeds";
import { Button } from "../../ui/Button";
import { DataTable, type Column } from "../../ui/DataTable";
import { Tag } from "../../ui/Tag";
import { EmptyState, LoadError, LoadingState } from "../../ui/states";
import { CountCell } from "./ControlledTable";
import { BookExportButton } from "./MedExport";
import { RefreshButton } from "./MedsBits";

/** One medication's register: every line with the balance after it, older lines on request, then the counts. Read only. */
export function ControlledBook({ med, onClose }: { med: ControlledMed; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const book = useControlledBook(orgId, med.medicationId);
  const pages = book.data?.pages ?? [];
  const entries = pages.flatMap((page) => page.entries);
  const counts = pages[0]?.counts ?? [];
  const none = <span className="pc-cell-muted">{t("common.none")}</span>;
  const columns: Column<BookEntry>[] = [
    { id: "at", header: t("facility.meds.book.columns.at"), isRowHeader: true, render: (row) => <span className="pc-num">{format.dateTime(row.occurredAt)}</span> },
    { id: "kind", header: t("facility.meds.book.columns.kind"), render: (row) => t(`facility.meds.book.kind.${row.kind}`) },
    { id: "quantity", header: t("facility.meds.book.columns.quantity"), render: (row) => <span className="pc-num">{format.number(row.quantity)}</span> },
    { id: "balance", header: t("facility.meds.book.columns.balanceAfter"), render: (row) => <span className="pc-num">{format.number(row.balanceAfter)}</span> },
    { id: "actor", header: t("facility.meds.book.columns.actor"), render: (row) => row.actorName ?? none },
    { id: "witness", header: t("facility.meds.book.columns.witness"), render: (row) => (row.isUnwitnessed ? <Tag tone="danger">{t("facility.meds.book.unwitnessed")}</Tag> : (row.witnessName ?? none)) },
  ];
  const countColumns: Column<ControlledCount>[] = [
    { id: "count", header: t("facility.meds.book.columns.count"), isRowHeader: true, render: (row) => <CountCell count={row} /> },
    { id: "witness", header: t("facility.meds.book.columns.witness"), render: (row) => row.witnessName ?? none },
    { id: "decided", header: t("facility.meds.book.columns.decided"), render: (row) => (row.decidedAt ? <span className="pc-num">{format.dateTime(row.decidedAt)}</span> : none) },
  ];
  const title = t("facility.meds.book.title", { medication: med.name });
  return (
    <section className="pc-card pc-panel" aria-label={title}>
      <div className="pc-panel__bar">
        <div>
          <h2 className="pc-meds__title">{title}</h2>
          <p className="pc-caption">{[med.residentName, med.dosage].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="pc-actions">
          <RefreshButton isBusy={book.isFetching && !book.isFetchingNextPage} onRefresh={() => void book.refetch()} />
          <BookExportButton medicationId={med.medicationId} head={med} entries={entries} counts={counts} hasMore={book.hasNextPage} />
          <Button variant="ghost" size="sm" onClick={onClose}><X size={16} aria-hidden="true" />{t("facility.meds.book.close")}</Button>
        </div>
      </div>
      <p className="pc-caption pc-meds__notice">{t("facility.meds.book.readOnly")}</p>
      {book.error && pages.length === 0 ? (
        <LoadError error={book.error} onRetry={() => void book.refetch()} />
      ) : pages.length === 0 ? (
        <LoadingState />
      ) : entries.length === 0 ? (
        <EmptyState icon={BookOpen} title={t("facility.meds.book.emptyTitle")} body={t("facility.meds.book.emptyBody")} />
      ) : (
        <>
          <DataTable caption={title} columns={columns} rows={entries} rowKey={(row) => String(row.id)} />
          {book.error ? <LoadError error={book.error} onRetry={() => void book.fetchNextPage()} /> : null}
          {book.hasNextPage ? (
            <div className="pc-meds__more">
              <Button variant="outline" size="sm" isLoading={book.isFetchingNextPage} onClick={() => void book.fetchNextPage()}>{t("facility.meds.book.more")}</Button>
            </div>
          ) : (
            <p className="pc-caption pc-meds__notice" role="status">{t("facility.meds.book.end", { count: entries.length })}</p>
          )}
        </>
      )}
      {counts.length > 0 ? (
        <>
          <h3 className="pc-meds__subtitle">{t("facility.meds.book.counts")}</h3>
          <DataTable caption={t("facility.meds.book.counts")} columns={countColumns} rows={counts} rowKey={(row) => row.countId} />
        </>
      ) : null}
    </section>
  );
}
