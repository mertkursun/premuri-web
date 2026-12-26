import { ClipboardList } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "../../../components/facility/ConfirmDialog";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { MedsNotice, RefreshButton, UnitFilter } from "../../../components/facility/meds/MedsBits";
import { OrderDialog } from "../../../components/facility/meds/OrderDialog";
import { OrderStateDialog } from "../../../components/facility/meds/OrderStateDialog";
import { OrderTable, type OrderAction } from "../../../components/facility/meds/OrderTable";
import { Pager } from "../../../components/facility/meds/Pager";
import { ResidentFilter } from "../../../components/facility/meds/ResidentFilter";
import { FilterSelect } from "../../../components/ui/FilterSelect";
import { Notice } from "../../../components/ui/Notice";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useMedOrders } from "../../../hooks/facility/medQueries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { ORDERS_PAGE_SIZE, verifyOrder } from "../../../services/facility/orders";
import type { Facility } from "../../../types/facility";
import { ORDER_FILTERS, type MedOrderRow, type OrderFilter } from "../../../types/facilityMeds";

/** `/console/meds/orders` (CH56): the medications of the residents with their orders; entry, verification, status and mode. */
export function OrdersPage() {
  return <FacilityFrame>{(facility) => <Orders key={facility.id} facility={facility} />}</FacilityFrame>;
}

const isFilter = (value: string | null): value is OrderFilter => (ORDER_FILTERS as readonly string[]).includes(value ?? "");

function Orders({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [unitId, setUnitId] = useState<string | null>(null);
  const [orgPatientId, setOrgPatientId] = useState<string | null>(null);
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState<{ action: OrderAction; row: MedOrderRow } | null>(null);
  const orders = useMedOrders(orgId, facility.id, { unitId, orgPatientId, filter, offset });
  /* A new question starts at its first page. */
  const ask = (change: () => void) => {
    change();
    setOffset(0);
  };
  const isFiltered = unitId !== null || orgPatientId !== null || filter !== "all";
  const page = orders.data;
  const close = () => setOpen(null);
  return (
    <section className="pc-card pc-panel" aria-label={t("facility.menu.orders")}>
      <div className="pc-panel__bar">
        <div className="pc-filters">
          <UnitFilter id="orders-unit" facilityId={facility.id} value={unitId} onChange={(value) => ask(() => setUnitId(value))} />
          <ResidentFilter id="orders-resident" facilityId={facility.id} unitId={unitId} value={orgPatientId} onChange={(value) => ask(() => setOrgPatientId(value))} />
          <FilterSelect
            id="orders-filter"
            label={t("facility.meds.orders.filterLabel")}
            value={filter === "all" ? null : filter}
            options={ORDER_FILTERS.filter((value) => value !== "all").map((value) => ({ value, label: t(`facility.meds.orders.filter.${value}`) }))}
            allLabel={t("facility.meds.orders.filter.all")}
            onChange={(value) => ask(() => setFilter(isFilter(value) ? value : "all"))}
          />
        </div>
        <RefreshButton isBusy={orders.isFetching} onRefresh={() => void orders.refetch()} />
      </div>
      <MedsNotice />
      {orders.error ? (
        <LoadError error={orders.error} onRetry={() => void orders.refetch()} />
      ) : !page ? (
        <LoadingState />
      ) : page.total === 0 ? (
        <EmptyState icon={ClipboardList} title={t(isFiltered ? "facility.meds.orders.noMatchTitle" : "facility.meds.orders.emptyTitle")} body={t(isFiltered ? "facility.meds.orders.noMatchBody" : "facility.meds.orders.emptyBody")} />
      ) : (
        <>
          {page.canEditOrders ? null : <Notice tone="info">{t("facility.meds.orders.noCapability")}</Notice>}
          <OrderTable rows={page.items} canEditOrders={page.canEditOrders} onAction={(action, row) => setOpen({ action, row })} />
          <Pager offset={page.offset} shown={page.items.length} total={page.total} pageSize={ORDERS_PAGE_SIZE} isBusy={orders.isFetching} onMove={setOffset} />
        </>
      )}
      {open?.action === "edit" ? <OrderDialog row={open.row} onClose={close} /> : null}
      {open?.action === "state" && open.row.order ? <OrderStateDialog row={open.row} order={open.row.order} onClose={close} /> : null}
      {open?.action === "verify" ? (
        <ConfirmDialog
          title={t("facility.meds.verify.title", { medication: open.row.name })}
          confirmLabel={t("facility.meds.verify.confirm")}
          refresh={[facilityKeys.medOrdersOf(orgId)]}
          onConfirm={() => verifyOrder(open.row.medicationId)}
          onClose={close}
        >
          <p>{t("facility.meds.verify.body", { resident: open.row.residentName })}</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}
