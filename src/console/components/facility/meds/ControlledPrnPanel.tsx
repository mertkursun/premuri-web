import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useControlledPrn } from "../../../hooks/facility/medQueries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { isMissingFunction } from "../../../services/facility/call";
import type { ControlledPrnItem } from "../../../types/facilityMeds";
import { Button } from "../../ui/Button";
import { DataTable, type Column } from "../../ui/DataTable";
import { Notice } from "../../ui/Notice";
import { LoadError } from "../../ui/states";
import { Tag } from "../../ui/Tag";
import { MedicationCell, RefreshButton, ResidentCell } from "./MedsBits";
import { PrnDoseDialog } from "./PrnDoseDialog";

/**
 * Witnessed as-needed medications, whose dose the app does not record. Nothing is drawn while there is none, or on a
 * server without the function.
 */
export function ControlledPrnPanel({ facilityId, unitId }: { facilityId: string; unitId: string | null }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const prn = useControlledPrn(orgId, facilityId, unitId);
  const [open, setOpen] = useState<ControlledPrnItem | null>(null);
  if (!prn.data) return prn.error && !isMissingFunction(prn.error) ? <LoadError error={prn.error} onRetry={() => void prn.refetch()} /> : null;
  const { items, witnesses, canRecord, isScanRequired } = prn.data;
  if (items.length === 0) return null;
  const isOffered = canRecord && !isScanRequired;

  const columns: Column<ControlledPrnItem>[] = [
    { id: "resident", header: t("facility.meds.orders.columns.resident"), isRowHeader: true, render: (row) => <ResidentCell name={row.residentName} place={row} /> },
    { id: "medication", header: t("facility.meds.orders.columns.medication"), render: (row) => <MedicationCell name={row.name} dosage={row.dosage} /> },
    {
      id: "last",
      header: t("facility.meds.prnDose.columns.last"),
      render: (row) => (
        <>
          <span className="pc-num">{row.lastGivenAt ? format.dateTime(row.lastGivenAt) : t("common.none")}</span>
          <span className="pc-caption pc-meds__sub">{t("facility.meds.prnDose.today", { count: row.givenToday })}</span>
          {row.pending ? <Tag tone="warning">{t("facility.meds.prnDose.waiting", { name: row.pending.witnessName ?? t("facility.meds.unknownPerson") })}</Tag> : null}
        </>
      ),
    },
    ...(isOffered
      ? [{
          id: "record",
          header: t("facility.meds.prnDose.columns.record"),
          render: (row: ControlledPrnItem) => (
            <Button variant="outline" size="sm" aria-label={t("facility.meds.prnDose.recordFor", { resident: row.residentName, medication: row.name })} onClick={() => setOpen(row)}>
              {t("facility.meds.prnDose.record")}
            </Button>
          ),
        }]
      : []),
  ];

  return (
    <section className="pc-card pc-panel" aria-labelledby="prn-title">
      <div className="pc-panel__bar">
        <h2 className="pc-subtitle" id="prn-title">{t("facility.meds.prnDose.heading")}</h2>
        <RefreshButton isBusy={prn.isFetching} onRefresh={() => void prn.refetch()} />
      </div>
      {canRecord ? null : <Notice tone="info">{t("facility.meds.prnDose.noCapability")}</Notice>}
      {isScanRequired ? <Notice tone="warning">{t("facility.meds.prnDose.scanRequired")}</Notice> : null}
      <DataTable caption={t("facility.meds.prnDose.heading")} columns={columns} rows={items} rowKey={(row) => row.medicationId} />
      {open ? <PrnDoseDialog key={open.medicationId} item={open} witnesses={witnesses} onClose={() => setOpen(null)} /> : null}
    </section>
  );
}
