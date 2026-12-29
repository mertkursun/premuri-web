import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { FilterSelect } from "../../../console/components/ui/FilterSelect";
import { Section } from "../../components/Facts";
import { Link } from "../../components/Link";
import { QueryBody } from "../../components/QueryBody";
import { Empty } from "../../components/states";
import { Table, type Column } from "../../components/Table";
import { day, shortId } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";

interface SubscriptionRow {
  userId: string;
  tier: string;
  store: string;
  productId: string | null;
  expiresAt: string | null;
  willRenew: boolean;
  isTrial: boolean;
}

const PAGE = 50;
const STORES = ["app_store", "play_store", "promotional", "unknown"];

/** Accounts that pay or once paid, by id only; a card is opened one at a time and recorded. */
export function SubscriptionList({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const [filters, setFilters] = useState({ tier: "", store: "", trial: "", offset: 0 });
  const change = (patch: Partial<typeof filters>) => setFilters((current) => ({ ...current, offset: 0, ...patch }));
  const query = useAdminQuery<{ rows: SubscriptionRow[]; total: number }>(call, "subscriptions.list", {
    tier: filters.tier || null,
    store: filters.store || null,
    trial: filters.trial === "" ? null : filters.trial === "yes",
    offset: filters.offset,
  });

  const columns: Column<SubscriptionRow>[] = [
    {
      id: "account",
      label: t("subs.col.account"),
      cell: (row) => (
        <Link className="pc-row-link" href={`/kullanicilar/${row.userId}`}>{`${t("subs.open")} (${shortId(row.userId)})`}</Link>
      ),
    },
    {
      id: "tier",
      label: t("subs.col.tier"),
      cell: (row) => <>{row.tier}{row.isTrial ? <> <span className="pc-tag">{t("subs.trial")}</span></> : null}</>,
    },
    { id: "store", label: t("subs.col.store"), cell: (row) => t(`subs.stores.${row.store}`) },
    { id: "product", label: t("subs.col.product"), cell: (row) => row.productId ?? "—" },
    { id: "expires", label: t("subs.col.expires"), isNumber: true, cell: (row) => day(row.expiresAt) },
    { id: "renew", label: t("subs.col.renew"), cell: (row) => t(row.willRenew ? "user.yes" : "user.no") },
  ];

  return (
    <Section title={t("subs.title")}>
      <div className="pc-actions" role="group" aria-label={t("common.filters")}>
        <FilterSelect id="subs-tier" label={t("subs.tier")} value={filters.tier} allLabel={t("common.all")} onChange={(tier) => change({ tier: tier ?? "" })}
          options={["pro", "plus", "free"].map((value) => ({ value, label: value }))} />
        <FilterSelect id="subs-store" label={t("subs.store")} value={filters.store} allLabel={t("common.all")} onChange={(store) => change({ store: store ?? "" })}
          options={STORES.map((value) => ({ value, label: t(`subs.stores.${value}`) }))} />
        <FilterSelect id="subs-trial" label={t("subs.trial")} value={filters.trial} allLabel={t("common.all")} onChange={(trial) => change({ trial: trial ?? "" })}
          options={[{ value: "yes", label: t("subs.trialOnly") }, { value: "no", label: t("subs.noTrial") }]} />
      </div>
      <QueryBody query={query}>
        {({ rows, total }) =>
          rows.length === 0 ? <Empty title={t("subs.empty")} /> : (
            <>
              <p className="pc-caption">{t("subs.total", { count: total })}</p>
              <Table caption={t("subs.title")} columns={columns} rows={rows} rowKey={(row) => row.userId} />
              <div className="pc-actions">
                <Button variant="ghost" size="sm" disabled={filters.offset === 0}
                  onClick={() => change({ offset: Math.max(0, filters.offset - PAGE) })}>{t("subs.prev")}</Button>
                <Button variant="ghost" size="sm" disabled={filters.offset + PAGE >= total}
                  onClick={() => change({ offset: filters.offset + PAGE })}>{t("subs.next")}</Button>
              </div>
            </>
          )}
      </QueryBody>
    </Section>
  );
}
