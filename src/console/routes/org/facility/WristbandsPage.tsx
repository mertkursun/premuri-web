import { Check, Minus, ScanQrCode } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "../../../components/facility/ConfirmDialog";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { RefreshButton, ResidentCell, UnitFilter } from "../../../components/facility/meds/MedsBits";
import { DataTable, type Column } from "../../../components/ui/DataTable";
import { Notice } from "../../../components/ui/Notice";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { Switch } from "../../../components/ui/Switch";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useWristbands } from "../../../hooks/facility/medQueries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { canManageStaff } from "../../../lib/staffModel";
import { setResidentScan } from "../../../services/facility/medReads";
import type { Facility } from "../../../types/facility";
import type { Wristband } from "../../../types/facilityMeds";

/**
 * `/console/residents/wristbands` (CH147): which resident has a wristband code, and whether a dose needs it scanned.
 * The codes themselves are never asked for here: the console cannot draw a QR yet, so there is no print view.
 */
export function WristbandsPage() {
  return <FacilityFrame>{(facility) => <Wristbands key={facility.id} facility={facility} />}</FacilityFrame>;
}

function Wristbands({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId, role, format } = useOrgScope();
  const [unitId, setUnitId] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const bands = useWristbands(orgId, facility.id, unitId);
  const list = bands.data;
  const without = (list?.items ?? []).filter((item) => !item.hasToken).length;
  const none = <span className="pc-cell-muted">{t("common.none")}</span>;
  const columns: Column<Wristband>[] = [
    { id: "resident", header: t("facility.meds.orders.columns.resident"), isRowHeader: true, render: (row) => <ResidentCell name={row.birthYear ? `${row.displayName} · ${row.birthYear}` : row.displayName} place={row} /> },
    {
      id: "band",
      header: t("facility.meds.wristbands.columns.band"),
      render: (row) => (row.hasToken ? <span className="pc-meds__mark"><Check size={16} aria-hidden="true" />{t("facility.meds.wristbands.has")}</span> : <span className="pc-meds__mark pc-cell-muted"><Minus size={16} aria-hidden="true" />{t("facility.meds.wristbands.hasNot")}</span>),
    },
    { id: "issued", header: t("facility.meds.wristbands.columns.issued"), render: (row) => (row.issuedAt ? <span className="pc-num">{format.date(row.issuedAt)}</span> : none) },
    { id: "by", header: t("facility.meds.wristbands.columns.issuedBy"), render: (row) => row.issuedByName ?? none },
  ];
  return (
    <section className="pc-card pc-panel" aria-label={t("facility.menu.wristbands")}>
      <div className="pc-panel__bar">
        <div className="pc-filters">
          <UnitFilter id="wristbands-unit" facilityId={facility.id} value={unitId} onChange={setUnitId} />
        </div>
        <RefreshButton isBusy={bands.isFetching} onRefresh={() => void bands.refetch()} />
      </div>
      {!list ? (
        bands.error ? <LoadError error={bands.error} onRetry={() => void bands.refetch()} /> : <LoadingState />
      ) : (
        <>
          <div className="pc-meds__setting">
            <Switch
              label={t("facility.meds.wristbands.required")}
              hint={t(canManageStaff(role) ? "facility.meds.wristbands.requiredHint" : "facility.meds.wristbands.requiredReader")}
              isOn={list.isScanRequired}
              isDisabled={!canManageStaff(role)}
              onChange={() => setIsAsking(true)}
            />
          </div>
          <Notice tone="info">{t("facility.meds.wristbands.noPrint")}</Notice>
          {list.isTruncated ? <Notice tone="info">{t("facility.meds.wristbands.truncated")}</Notice> : null}
          {list.items.length === 0 ? (
            <EmptyState icon={ScanQrCode} title={t("facility.meds.wristbands.emptyTitle")} body={t("facility.meds.wristbands.emptyBody")} />
          ) : (
            <DataTable caption={t("facility.menu.wristbands")} columns={columns} rows={list.items} rowKey={(row) => row.orgPatientId} />
          )}
          {isAsking ? (
            <ConfirmDialog
              title={t(list.isScanRequired ? "facility.meds.wristbands.offTitle" : "facility.meds.wristbands.onTitle")}
              confirmLabel={t(list.isScanRequired ? "facility.meds.wristbands.offConfirm" : "facility.meds.wristbands.onConfirm")}
              refresh={[facilityKeys.wristbandsOf(orgId)]}
              onConfirm={() => setResidentScan(facility.id, !list.isScanRequired)}
              onClose={() => setIsAsking(false)}
            >
              <p>{t(list.isScanRequired ? "facility.meds.wristbands.offBody" : "facility.meds.wristbands.onBody")}</p>
              {!list.isScanRequired && without > 0 ? <p>{t("facility.meds.wristbands.onWithout", { count: without })}</p> : null}
            </ConfirmDialog>
          ) : null}
        </>
      )}
    </section>
  );
}
