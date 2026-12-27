import { ShieldAlert, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { canVerify } from "../../../lib/facility/orderForm";
import type { MedOrderRow } from "../../../types/facilityMeds";
import { Button } from "../../ui/Button";
import { DataTable, type Column } from "../../ui/DataTable";
import { Tag } from "../../ui/Tag";
import { MedicationCell, ResidentCell } from "./MedsBits";

export type OrderAction = "edit" | "verify" | "state";
interface OrderTableProps { rows: readonly MedOrderRow[]; canEditOrders: boolean; onAction: (action: OrderAction, row: MedOrderRow) => void }

const STATUS_TONE = { active: "success", held: "warning", stopped: "neutral" } as const;

/** Residents' medications with their orders. A medication without an order, and an order nobody verified, say so in words. */
export function OrderTable({ rows, canEditOrders, onAction }: OrderTableProps) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const none = <span className="pc-cell-muted">{t("common.none")}</span>;
  const columns: Column<MedOrderRow>[] = [
    { id: "resident", header: t("facility.meds.orders.columns.resident"), isRowHeader: true, render: (row) => <ResidentCell name={row.residentName} place={row} /> },
    {
      id: "medication",
      header: t("facility.meds.orders.columns.medication"),
      render: (row) => (
        <>
          <MedicationCell name={row.name} dosage={row.dosage} times={row.times} />
          <span className="pc-meds__tags">
            {row.order?.isControlled ? <Tag tone="danger">{t("facility.meds.tag.controlled")}</Tag> : null}
            {row.order?.isPrn ? <Tag>{t("facility.meds.tag.prn")}</Tag> : null}
            {row.order && !row.order.isControlled && row.order.requiresWitness ? <Tag>{t("facility.meds.tag.witness")}</Tag> : null}
          </span>
        </>
      ),
    },
    { id: "mode", header: t("facility.meds.orders.columns.mode"), render: (row) => (row.order ? t(`facility.meds.mode.${row.order.adminMode}`) : none) },
    { id: "prescriber", header: t("facility.meds.orders.columns.prescriber"), render: (row) => row.order?.prescriberName ?? none },
    {
      id: "status",
      header: t("facility.meds.orders.columns.status"),
      render: (row) => (row.order ? <Tag tone={STATUS_TONE[row.order.status]}>{t(`facility.meds.orderStatus.${row.order.status}`)}</Tag> : <Tag tone="warning">{t("facility.meds.orders.missing")}</Tag>),
    },
    {
      id: "verification",
      header: t("facility.meds.orders.columns.verification"),
      render: (row) => {
        if (!row.order) return none;
        if (!row.order.isVerified) {
          return (
            <>
              <span className="pc-meds__mark pc-meds__mark--warn"><ShieldAlert size={16} aria-hidden="true" />{t("facility.meds.orders.unverified")}</span>
              {row.order.enteredByName ? <span className="pc-caption pc-meds__sub">{t("facility.meds.orders.enteredBy", { name: row.order.enteredByName })}</span> : null}
            </>
          );
        }
        return (
          <>
            <span className="pc-meds__mark"><ShieldCheck size={16} aria-hidden="true" />{t("facility.meds.orders.verified")}</span>
            {row.order.verifiedAt ? <span className="pc-caption pc-meds__sub">{[row.order.verifiedByName, format.date(row.order.verifiedAt)].filter(Boolean).join(" · ")}</span> : null}
          </>
        );
      },
    },
    ...(canEditOrders
      ? [{
          id: "actions",
          header: t("facility.meds.orders.columns.actions"),
          isHeaderHidden: true,
          render: (row: MedOrderRow) => {
            const about = { medication: row.name, resident: row.residentName };
            return (
              <span className="pc-meds__actions">
                <Button variant="outline" size="sm" aria-label={t(row.order ? "facility.meds.orders.editFor" : "facility.meds.orders.enterFor", about)} onClick={() => onAction("edit", row)}>{t(row.order ? "facility.meds.orders.edit" : "facility.meds.orders.enter")}</Button>
                {canVerify(row, canEditOrders) ? <Button variant="soft" size="sm" aria-label={t("facility.meds.orders.verifyFor", about)} onClick={() => onAction("verify", row)}>{t("facility.meds.orders.verify")}</Button> : null}
                {row.order ? <Button variant="ghost" size="sm" aria-label={t("facility.meds.orders.stateFor", about)} onClick={() => onAction("state", row)}>{t("facility.meds.orders.state")}</Button> : null}
              </span>
            );
          },
        } satisfies Column<MedOrderRow>]
      : []),
  ];
  return <DataTable caption={t("facility.menu.orders")} columns={columns} rows={rows} rowKey={(row) => row.medicationId} />;
}
