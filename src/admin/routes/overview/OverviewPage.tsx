import { useTranslation } from "react-i18next";
import { Link } from "../../components/Link";
import { QueryBody } from "../../components/QueryBody";
import { dash, money } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import { totalsByCurrency } from "../billing/model";
import type { PrivacySummary } from "../privacy/model";
import { problemCount, type SystemHealth } from "../system/model";
import type { Overview } from "./model";
import { GrowthChart } from "./GrowthChart";
import { EndingContracts, MonthPayments, RecentLeads } from "./OverviewLists";

interface Kpi {
  id: string;
  href: string;
  value: number | string;
  note: string;
}

/** `isBeside`: next to the chart, two in a row, as tall as the chart; its name is only read out. */
function KpiRow({ title, items, isBeside = false }: { title: string; items: readonly Kpi[]; isBeside?: boolean }) {
  const { t } = useTranslation();
  return (
    <section className={isBeside ? "pc-overview-kpis pc-overview-kpis--beside" : "pc-overview-kpis"} aria-label={title}>
      {isBeside ? null : <h2 className="pc-subtitle">{title}</h2>}
      <div className="pc-kpis">
        {items.map((item) => (
          <Link key={item.id} className="pc-card pc-kpi" href={item.href}>
            <span className="pc-kpi__label">{t(`overview.${item.id}`)}</span>
            <span className={typeof item.value === "string" ? "pc-kpi__value pc-kpi__value--money pc-num" : "pc-kpi__value pc-num"}>{item.value}</span>
            <span className="pc-kpi__note">{item.note}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Amounts in different currencies stand side by side; they are never added together. */
const amounts = (totals: readonly (readonly [string, number])[]) =>
  totals.length === 0 ? dash : totals.map(([currency, sum]) => money(sum, currency)).join(" + ");

export function OverviewPage({ call }: { call: AdminCall }) {
  const query = useAdminQuery<Overview>(call, "overview.get");
  return <QueryBody query={query}>{(data) => <OverviewView call={call} data={data} />}</QueryBody>;
}

function OverviewView({ call, data }: { call: AdminCall; data: Overview }) {
  const { t } = useTranslation();
  // PRD: the overview also warns about the system; if that read fails, the screen itself says so
  const system = useAdminQuery<SystemHealth>(call, "system.get");
  // AP37: a KVKK request within a week of its date, or past it
  const privacy = useAdminQuery<PrivacySummary>(call, "privacy.summary");
  const due = privacy.data?.open === undefined ? null : privacy.data.dueSoon + privacy.data.overdue;
  const problems = system.data?.jobs !== undefined ? problemCount(system.data) : null;

  const { orgs, users, members, billing } = data;
  const net = amounts(totalsByCurrency(billing.rows.map((row) => ({ ...row, total: row.net ?? 0 }))));
  const state: Kpi[] = [
    { id: "orgs", href: "/kurumlar", value: orgs.open, note: t("overview.orgsNote", { count: orgs.trial }) },
    { id: "people", href: "/kurumlar", value: orgs.people, note: t("overview.peopleNote") },
    { id: "expected", href: `/tahsilat?month=${billing.month.slice(0, 7)}`, value: amounts(totalsByCurrency(billing.rows)), note: t("overview.expectedNote", { net }) },
    { id: "users", href: "/kullanicilar", value: users.total, note: t("overview.usersNote", { count: users.recent }) },
    { id: "members", href: "/abonelikler", value: members.plus + members.pro, note: t("overview.membersNote", members) },
  ];
  const look = (count: number) => t(count === 0 ? "overview.nothing" : "overview.look");
  const unpaid = amounts(data.unpaidTotals.map((row) => [row.currency, row.total] as const));
  const waiting: Kpi[] = [
    { id: "newLeads", href: "/basvurular?status=new", value: data.newLeads, note: look(data.newLeads) },
    { id: "unpaidInvoices", href: "/tahsilat?view=unpaid", value: data.unpaidInvoices, note: data.unpaidInvoices === 0 ? look(0) : t("overview.unpaidNote", { amount: unpaid }) },
    { id: "endingContracts", href: "/tahsilat?view=contracts", value: data.endingContracts, note: look(data.endingContracts) },
    ...(due === null ? [] : [{ id: "privacy", href: "/basvurular-kvkk", value: due, note: look(due) }]),
    ...(problems === null ? [] : [{ id: "system", href: "/sistem", value: problems, note: look(problems) }]),
  ];
  return (
    <div className="pc-stack">
      <KpiRow title={t("overview.state")} items={state} />
      <div className="pc-overview-pair pc-overview-pair--even">
        <GrowthChart call={call} />
        <KpiRow title={t("overview.waiting")} items={waiting} isBeside />
      </div>
      <MonthPayments billing={billing} />
      <div className="pc-overview-pair">
        <RecentLeads leads={data.leads} />
        <EndingContracts rows={data.ending} />
      </div>
    </div>
  );
}
