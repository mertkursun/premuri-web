import { Check, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { stockGap } from "../../../lib/facility/mar";
import type { ControlledCount, ControlledMed } from "../../../types/facilityMeds";
import { Button } from "../../ui/Button";
import { DataTable, type Column } from "../../ui/DataTable";
import { Tag } from "../../ui/Tag";
import { MedicationCell, ResidentCell } from "./MedsBits";

const COUNT_TONE = { pending_witness: "warning", confirmed: "success", expired: "neutral", declined: "danger" } as const;

/** A count: what was counted against what the book expected, its outcome, and who counted. */
export function CountCell({ count }: { count: ControlledCount }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  return (
    <>
      <span className="pc-num">{t("facility.meds.controlled.counted", { counted: count.counted, expected: count.expected })}</span>{" "}
      <Tag tone={COUNT_TONE[count.status]}>{t(`facility.meds.countStatus.${count.status}`)}</Tag>
      <span className="pc-caption pc-meds__sub">{[count.countedByName, format.dateTime(count.createdAt)].filter(Boolean).join(" · ")}</span>
      {count.witnessName ? <span className="pc-caption pc-meds__sub">{t("facility.meds.controlled.countWitness", { name: count.witnessName })}</span> : null}
    </>
  );
}

/** Controlled medications: the book's balance beside the stock, the difference in words, and the last count. */
export function ControlledTable({ rows, openId, onOpen }: { rows: readonly ControlledMed[]; openId: string | null; onOpen: (med: ControlledMed) => void }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const none = <span className="pc-cell-muted">{t("common.none")}</span>;
  const amount = (value: number | null) => (value === null ? none : <span className="pc-num">{format.number(value)}</span>);
  const columns: Column<ControlledMed>[] = [
    { id: "resident", header: t("facility.meds.orders.columns.resident"), isRowHeader: true, render: (row) => <ResidentCell name={row.residentName} place={row} /> },
    {
      id: "medication",
      header: t("facility.meds.orders.columns.medication"),
      render: (row) => (
        <>
          <MedicationCell name={row.name} dosage={row.dosage} />
          <span className="pc-meds__tags">
            {row.isArchived ? <Tag>{t("facility.meds.tag.archived")}</Tag> : null}
            {row.isControlled ? null : <Tag tone="warning">{t("facility.meds.controlled.noLongerControlled")}</Tag>}
            {row.orderStatus && row.orderStatus !== "active" ? <Tag>{t(`facility.meds.orderStatus.${row.orderStatus}`)}</Tag> : null}
          </span>
        </>
      ),
    },
    { id: "balance", header: t("facility.meds.controlled.columns.balance"), render: (row) => (row.balance === null ? <span className="pc-cell-muted">{t("facility.meds.controlled.bookEmpty")}</span> : amount(row.balance)) },
    { id: "stock", header: t("facility.meds.controlled.columns.stock"), render: (row) => amount(row.currentQuantity) },
    {
      id: "gap",
      header: t("facility.meds.controlled.columns.gap"),
      render: (row) => {
        const gap = stockGap(row);
        if (gap === null) return none;
        if (!row.isStockDifferent && gap === 0) return <span className="pc-meds__mark"><Check size={16} aria-hidden="true" />{t("facility.meds.controlled.gapNone")}</span>;
        return <span className="pc-meds__mark pc-meds__mark--warn pc-num"><TriangleAlert size={16} aria-hidden="true" />{t("facility.meds.controlled.gap", { amount: `${gap > 0 ? "+" : "−"}${format.number(Math.abs(gap))}` })}</span>;
      },
    },
    { id: "count", header: t("facility.meds.controlled.columns.lastCount"), render: (row) => (row.lastCount ? <CountCell count={row.lastCount} /> : <span className="pc-cell-muted">{t("facility.meds.controlled.noCount")}</span>) },
    {
      id: "entries",
      header: t("facility.meds.controlled.columns.entries"),
      render: (row) => (
        <>
          <span className="pc-num">{format.number(row.entries)}</span>
          {row.unwitnessedEntries > 0 ? <span className="pc-meds__tags"><Tag tone="danger">{t("facility.meds.controlled.unwitnessed", { count: row.unwitnessedEntries })}</Tag></span> : null}
        </>
      ),
    },
    {
      id: "open",
      header: t("facility.meds.controlled.columns.book"),
      isHeaderHidden: true,
      render: (row) => (
        <Button variant="outline" size="sm" aria-pressed={row.medicationId === openId} aria-label={t("facility.meds.controlled.openFor", { medication: row.name, resident: row.residentName })} onClick={() => onOpen(row)}>
          {t("facility.meds.controlled.open")}
        </Button>
      ),
    },
  ];
  return <DataTable caption={t("facility.menu.controlled")} columns={columns} rows={rows} rowKey={(row) => row.medicationId} />;
}
