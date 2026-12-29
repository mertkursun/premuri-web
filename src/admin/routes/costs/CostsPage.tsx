import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { Section } from "../../components/Facts";
import { QueryBody } from "../../components/QueryBody";
import { Table, type Column } from "../../components/Table";
import { dash, today } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import { AccountUsage, DailyUsage, OrgUsage } from "./CostTables";
import { estimateText } from "./estimateText";
import { isOverThreshold, ITEMS, priceOf, type CostReport, type Item } from "./model";
import { PriceDialog } from "./PriceDialog";

const unit = (value: number, currency: string) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency, maximumFractionDigits: 6 }).format(value);

function Totals({ report, onEdit }: { report: CostReport; onEdit: (item: Item) => void }) {
  const { t } = useTranslation();
  const rows = ITEMS.map((item) => ({ item, count: report.totals[item] ?? null, price: priceOf(report.prices, item) }));
  const columns: Column<(typeof rows)[number]>[] = [
    { id: "item", label: t("costs.itemLabel"), cell: (row) => t(`costs.item.${row.item}`) },
    {
      id: "count",
      label: t("costs.count"),
      cell: (row) => (
        <>
          {row.count ?? t("costs.noCount")}
          {isOverThreshold(row.count, row.price) ? <> <span className="pc-tag pc-tag--danger">{t("costs.over")}</span></> : null}
        </>
      ),
      isNumber: true,
    },
    { id: "price", label: t("costs.unitPrice"), cell: (row) => (row.price?.unitPrice == null ? t("costs.noPrice") : unit(row.price.unitPrice, row.price.currency)), isNumber: true },
    {
      id: "estimate",
      label: t("costs.estimate"),
      cell: (row) => {
        if (row.price?.unitPrice == null) return t("costs.noPrice");
        return row.count === null ? dash : unit(Number((row.price.unitPrice * row.count).toFixed(2)), row.price.currency);
      },
      isNumber: true,
    },
    {
      id: "edit",
      label: t("costs.actions"),
      cell: (row) => (
        <Button variant="ghost" size="sm" aria-label={t("costs.editTitle", { item: t(`costs.item.${row.item}`) })} onClick={() => onEdit(row.item)}>
          {t("costs.edit")}
        </Button>
      ),
    },
  ];
  return (
    <Section title={t("costs.totals")}>
      <Table caption={t("costs.totals")} columns={columns} rows={rows} rowKey={(row) => row.item} />
      <p>{t("costs.total", { amount: estimateText(t, report.totals, report.prices) })}</p>
      <p className="pc-caption">{t("costs.notCounted")}</p>
    </Section>
  );
}

export function CostsPage({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const current = today().slice(0, 7);
  const [month, setMonth] = useState(current);
  const [editing, setEditing] = useState<Item | null>(null);
  const query = useAdminQuery<CostReport>(call, "costs.get", { month: `${month}-01` });
  return (
    <div className="pc-stack">
      <Notice tone="info">{t("costs.disclaimer")}</Notice>
      <div className="pc-fields-row pc-pagebar">
        <TextField id="cost-month" type="month" label={t("costs.month")} value={month} max={current} onChange={(event) => setMonth(event.target.value || current)} />
      </div>
      <QueryBody query={query}>
        {(report) => (
          <>
            {report.coveredDays === 0 ? <Notice tone="info">{t("costs.noRollup")}</Notice> : <p className="pc-caption">{t("costs.covered", { count: report.coveredDays })}</p>}
            {report.detailComplete ? null : <Notice tone="info">{t("costs.incomplete")}</Notice>}
            <Totals report={report} onEdit={setEditing} />
            <OrgUsage report={report} />
            <AccountUsage report={report} />
            <DailyUsage days={report.days} />
            {editing ? <PriceDialog call={call} item={editing} price={priceOf(report.prices, editing)} onClose={() => setEditing(null)} /> : null}
          </>
        )}
      </QueryBody>
    </div>
  );
}
