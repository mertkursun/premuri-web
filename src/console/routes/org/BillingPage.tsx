import { useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CurrentUsage } from "../../components/billing/CurrentUsage";
import { DataTable, type Column } from "../../components/ui/DataTable";
import { EmptyState, LoadError, LoadingState } from "../../components/ui/states";
import { keys } from "../../hooks/queryKeys";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { firstOfMonth } from "../../lib/dateRange";
import { localDay } from "../../lib/format";
import { formatMoney } from "../../lib/money";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchUsageEstimate, fetchContract, fetchUsage } from "../../services/usage";
import type { OrgContract, UsageMonth } from "../../types/org";

/** `/console/billing` (E40, owner only). Every amount comes from SQL; nothing is multiplied here. */
export function BillingPage() {
  const { t, i18n } = useTranslation("console");
  const { orgId, timeZone, format } = useOrgScope();
  const today = localDay(useNow(), timeZone);
  const current = firstOfMonth(today);
  const contract = useQuery<{ contract: OrgContract | null }, OrgError>({ queryKey: keys.contract(orgId), queryFn: () => orThrow(fetchContract(orgId, today)) });
  const usage = useQuery<UsageMonth[], OrgError>({ queryKey: keys.usage(orgId), queryFn: () => orThrow(fetchUsage(orgId)) });
  const estimate = useQuery<{ usage: UsageMonth | null }, OrgError>({ queryKey: keys.usageNow(orgId, current), queryFn: () => orThrow(fetchUsageEstimate(orgId)), retry: false });
  const monthLabel = (day: string) => new Intl.DateTimeFormat(i18n.language, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${day.slice(0, 10)}T00:00:00Z`));
  const money = (value: number, row: UsageMonth) => formatMoney(value, row.currency, i18n.language);
  const inForce = contract.data?.contract;

  const columns: Column<UsageMonth>[] = [
    { id: "month", header: t("billing.month"), isRowHeader: true, render: (row) => <span className="pc-num">{monthLabel(row.month)}</span> },
    { id: "patients", header: t("billing.patientMonths"), render: (row) => <span className="pc-num">{format.number(row.patientMonths)}</span> },
    { id: "unit", header: t("billing.unit"), render: (row) => <span className="pc-num">{money(row.patientUnit, row)}</span> },
    { id: "net", header: t("billing.net"), render: (row) => <span className="pc-num">{money(row.net, row)}</span> },
    { id: "vat", header: t("billing.vatColumn"), render: (row) => <span className="pc-num">{money(row.vat, row)}</span> },
    { id: "total", header: t("billing.total"), render: (row) => <strong className="pc-num">{money(row.total, row)}</strong> },
  ];
  const past = usage.data?.filter((row) => row.month.slice(0, 10) !== current);

  return (
    <div className="pc-stack">
      {inForce ? <p className="pc-caption pc-num">{t(inForce.endsOn ? "billing.contract" : "billing.contractOpen", { plan: t(`billing.plan.${inForce.planCode}`, { defaultValue: inForce.planCode }), from: format.day(inForce.startsOn), to: inForce.endsOn ? format.day(inForce.endsOn) : "" })}</p> : null}
      <CurrentUsage title={t("billing.current", { month: monthLabel(estimate.data?.usage?.month ?? current) })} usage={estimate.data?.usage} error={estimate.error} isLoading={estimate.isLoading} onRetry={() => void estimate.refetch()} money={money} number={format.number} />
      <section className="pc-card pc-panel pc-usage-months" aria-labelledby="usage-title">
        <div className="pc-panel__bar">
          <h2 className="pc-subtitle" id="usage-title">{t("billing.past")}</h2>
        </div>
        {!past ? (
          usage.error ? <LoadError error={usage.error} onRetry={() => void usage.refetch()} /> : <LoadingState />
        ) : past.length > 0 ? (
          <DataTable caption={t("billing.past")} columns={columns} rows={past} rowKey={(row) => row.month} />
        ) : (
          <EmptyState icon={Receipt} title={t("billing.empty")} />
        )}
        <p className="pc-panel__foot">{t("billing.invoice")}</p>
      </section>
    </div>
  );
}
