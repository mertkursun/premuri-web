import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import type { Mar, MarConflict, MarOtherDose, MarPrn, MarVoid } from "../../../types/facilityMeds";
import { DataTable, type Column } from "../../ui/DataTable";
import { Tag } from "../../ui/Tag";

type Named<T> = T & { medicationName: string };

/** What the grid does not hold: as-needed doses, doses given outside a round, records taken back, and conflicts. Each list appears only when it has a line. */
export function MarLists({ mar }: { mar: Mar }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const nameOf = (medicationId: string) => mar.medications.find((medication) => medication.medicationId === medicationId)?.name ?? t("common.none");
  const none = <span className="pc-cell-muted">{t("common.none")}</span>;
  const person = (name: string | null) => name ?? t("facility.meds.unknownPerson");
  const reason = (code: string | null) => (code ? t(`facility.meds.reason.${code}`, { defaultValue: code }) : none);
  const slotOf = (row: { doseDate: string | null; doseTime: string | null }) => (row.doseDate && row.doseTime ? <span className="pc-num">{format.day(row.doseDate)} {row.doseTime}</span> : t("facility.meds.tag.prn"));
  const prn: Named<MarPrn>[] = mar.medications.flatMap((medication) => medication.prn.map((dose) => ({ ...dose, medicationName: medication.name })));
  const other: Named<MarOtherDose>[] = mar.medications.flatMap((medication) => medication.otherDoses.map((dose) => ({ ...dose, medicationName: medication.name })));
  const prnColumns: Column<Named<MarPrn>>[] = [
    { id: "at", header: t("facility.meds.mar.lists.givenAt"), isRowHeader: true, render: (row) => <span className="pc-num">{format.dateTime(row.givenAt)}</span> },
    { id: "medication", header: t("facility.meds.orders.columns.medication"), render: (row) => <>{row.medicationName} {row.isOverLimit ? <Tag tone="danger">{t("facility.meds.mar.lists.overLimit")}</Tag> : null}</> },
    { id: "reason", header: t("facility.meds.mar.detail.reason"), render: (row) => <>{reason(row.reasonCode)}{row.note ? <span className="pc-caption pc-meds__sub">{row.note}</span> : null}</> },
    { id: "by", header: t("facility.meds.mar.lists.givenBy"), render: (row) => <>{person(row.givenByName)}{row.witnessStatus ? <span className="pc-caption pc-meds__sub">{[row.witnessName, t(`facility.meds.witness.${row.witnessStatus}`)].filter(Boolean).join(" · ")}</span> : null}</> },
    {
      id: "followup",
      header: t("facility.meds.mar.lists.followup"),
      render: (row) => (row.followupAt ? <>{row.followupNote ?? t("facility.meds.mar.lists.followupDone")}<span className="pc-caption pc-meds__sub pc-num">{[row.followupByName, format.dateTime(row.followupAt)].filter(Boolean).join(" · ")}</span></> : row.followupDueAt ? <Tag tone="warning">{t("facility.meds.mar.lists.followupDue", { at: format.dateTime(row.followupDueAt) })}</Tag> : none),
    },
  ];
  const otherColumns: Column<Named<MarOtherDose>>[] = [
    { id: "at", header: t("facility.meds.mar.lists.givenAt"), isRowHeader: true, render: (row) => <span className="pc-num">{format.dateTime(row.givenAt)}</span> },
    { id: "medication", header: t("facility.meds.orders.columns.medication"), render: (row) => row.medicationName },
    { id: "by", header: t("facility.meds.mar.lists.givenBy"), render: (row) => person(row.givenByName) },
  ];
  const voidColumns: Column<MarVoid>[] = [
    { id: "at", header: t("facility.meds.mar.lists.voidedAt"), isRowHeader: true, render: (row) => <span className="pc-num">{format.dateTime(row.voidedAt)}</span> },
    { id: "medication", header: t("facility.meds.orders.columns.medication"), render: (row) => nameOf(row.medicationId) },
    { id: "slot", header: t("facility.meds.mar.lists.slot"), render: slotOf },
    { id: "what", header: t("facility.meds.mar.lists.what"), render: (row) => `${t(`facility.meds.mar.voidWhat.${row.what}`)} · ${t(`facility.meds.mar.voidKind.${row.kind}`)}` },
    { id: "recorded", header: t("facility.meds.mar.lists.recordedBy"), render: (row) => person(row.recordedByName) },
    { id: "voided", header: t("facility.meds.mar.lists.voidedBy"), render: (row) => (row.isBySystem ? t("facility.meds.mar.lists.system") : person(row.voidedByName)) },
  ];
  const conflictColumns: Column<MarConflict>[] = [
    { id: "slot", header: t("facility.meds.mar.lists.slot"), isRowHeader: true, render: slotOf },
    { id: "medication", header: t("facility.meds.orders.columns.medication"), render: (row) => nameOf(row.medicationId) },
    { id: "outcome", header: t("facility.meds.mar.lists.lateRecord"), render: (row) => t(`facility.meds.mar.state.${row.outcome}`) },
    { id: "by", header: t("facility.meds.mar.lists.recordedBy"), render: (row) => <>{person(row.recordedByName)}<span className="pc-caption pc-meds__sub pc-num">{format.dateTime(row.receivedAt)}</span></> },
    { id: "resolution", header: t("facility.meds.mar.lists.resolution"), render: (row) => (row.resolution ? <>{t(`facility.meds.mar.resolution.${row.resolution}`)}{row.resolvedByName ? <span className="pc-caption pc-meds__sub">{row.resolvedByName}</span> : null}</> : <Tag tone="warning">{t("facility.meds.mar.lists.unresolved")}</Tag>) },
  ];
  const block = <T,>(key: "prn" | "other" | "voids" | "conflicts", columns: Column<T>[], rows: readonly T[], rowKey: (row: T, index: number) => string) =>
    rows.length === 0 ? null : (
      <div className="pc-mar__list">
        <h3 className="pc-meds__subtitle">{t(`facility.meds.mar.lists.${key}`)}</h3>
        {key === "other" ? <p className="pc-caption pc-meds__notice">{t("facility.meds.mar.lists.otherNote")}</p> : null}
        <DataTable caption={t(`facility.meds.mar.lists.${key}`)} columns={columns} rows={rows} rowKey={(row) => rowKey(row, rows.indexOf(row))} />
      </div>
    );
  return (
    <>
      {block("prn", prnColumns, prn, (row) => row.logId)}
      {block("other", otherColumns, other, (row) => row.logId)}
      {block("voids", voidColumns, mar.voids, (row, index) => `${row.medicationId}-${row.voidedAt}-${index}`)}
      {block("conflicts", conflictColumns, mar.conflicts, (row) => row.conflictId)}
    </>
  );
}
