import { Printer, ScanQrCode } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "../../../components/facility/ConfirmDialog";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { RefreshButton, UnitFilter } from "../../../components/facility/meds/MedsBits";
import { WristbandTable } from "../../../components/facility/wristbands/WristbandTable";
import { Button } from "../../../components/ui/Button";
import { Notice } from "../../../components/ui/Notice";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { Switch } from "../../../components/ui/Switch";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useWristbands } from "../../../hooks/facility/medQueries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { RESIDENT_SCAN_READY } from "../../../lib/facility/constants";
import { canManageStaff } from "../../../lib/staffModel";
import { setResidentScan } from "../../../services/facility/medReads";
import type { Facility } from "../../../types/facility";

/* The print view and the QR generator it draws with are one chunk, fetched when the view is first opened. */
const WristbandPrint = lazy(() => import("../../../components/facility/wristbands/WristbandPrint"));

/**
 * `/console/residents/wristbands` (CH147): which resident has a wristband code, whether a dose needs it scanned, and
 * the print view. The list never asks for the codes; only the print view does, and it keeps them while it is open.
 */
export function WristbandsPage() {
  return <FacilityFrame>{(facility) => <Wristbands key={facility.id} facility={facility} />}</FacilityFrame>;
}

function Wristbands({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const [unitId, setUnitId] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const printButton = useRef<HTMLButtonElement>(null);
  const hasPrinted = useRef(false);
  useEffect(() => {
    /* Back from the print view: the focus returns to what opened it. */
    if (!isPrinting && hasPrinted.current) printButton.current?.focus();
    hasPrinted.current = isPrinting;
  }, [isPrinting]);
  const bands = useWristbands(orgId, facility.id, unitId);
  const list = bands.data;
  const without = (list?.items ?? []).filter((item) => !item.hasToken).length;
  /* No scanner in the mobile app yet: the requirement cannot be turned on, only off (`RESIDENT_SCAN_READY`). */
  const canChangeScan = RESIDENT_SCAN_READY || list?.isScanRequired === true;
  const openPrint = () => setIsPrinting(true);
  if (isPrinting) {
    return (
      <section className="pc-card pc-panel" aria-label={t("facility.meds.wristbands.print.title")}>
        <Suspense fallback={<LoadingState />}>
          <WristbandPrint facilityId={facility.id} unitId={unitId} onClose={() => setIsPrinting(false)} />
        </Suspense>
      </section>
    );
  }
  return (
    <section className="pc-card pc-panel" aria-label={t("facility.menu.wristbands")}>
      <div className="pc-panel__bar">
        <div className="pc-filters">
          <UnitFilter id="wristbands-unit" facilityId={facility.id} value={unitId} onChange={setUnitId} />
        </div>
        <div className="pc-bands__actions">
          <RefreshButton isBusy={bands.isFetching} onRefresh={() => void bands.refetch()} />
          <Button ref={printButton} size="sm" disabled={!list || list.items.length === 0} onClick={openPrint}>
            <Printer size={16} aria-hidden="true" />
            {t("facility.meds.wristbands.print.open")}
          </Button>
        </div>
      </div>
      {!list ? (
        bands.error ? <LoadError error={bands.error} onRetry={() => void bands.refetch()} /> : <LoadingState />
      ) : (
        <>
          <div className="pc-meds__setting">
            <Switch
              label={t("facility.meds.wristbands.required")}
              hint={t(!canManageStaff(role) ? "facility.meds.wristbands.requiredReader" : canChangeScan ? "facility.meds.wristbands.requiredHint" : "facility.meds.wristbands.notReady")}
              isOn={list.isScanRequired}
              isDisabled={!canManageStaff(role) || !canChangeScan}
              onChange={() => setIsAsking(true)}
            />
          </div>
          <p className="pc-caption pc-meds__notice">{t("facility.meds.wristbands.appVersionNote")}</p>
          {!RESIDENT_SCAN_READY && list.isScanRequired ? <Notice tone="error">{t("facility.meds.wristbands.notReadyOn")}</Notice> : null}
          {without > 0 ? (
            <Notice tone="info" action={<Button variant="outline" size="sm" onClick={openPrint}>{t("facility.meds.wristbands.withoutAction")}</Button>}>
              {t("facility.meds.wristbands.withoutHint", { count: without })}
            </Notice>
          ) : null}
          {list.isTruncated ? <Notice tone="info">{t("facility.meds.wristbands.truncated")}</Notice> : null}
          {list.items.length === 0 ? (
            <EmptyState icon={ScanQrCode} title={t("facility.meds.wristbands.emptyTitle")} body={t("facility.meds.wristbands.emptyBody")} />
          ) : (
            <WristbandTable rows={list.items} />
          )}
          {isAsking && canChangeScan ? (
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
