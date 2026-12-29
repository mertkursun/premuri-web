import { useTranslation } from "react-i18next";
import { Section } from "../../components/Facts";
import { Link } from "../../components/Link";
import { Empty } from "../../components/states";
import { Table } from "../../components/Table";
import { dash, day, money, monthName } from "../../format";
import type { BillingMonth, EndingContract } from "../billing/model";
import type { Growth } from "../growth/model";
import type { Overview } from "./model";

/** Longer lists stay on their own page; the card links there. */
const MAX_ROWS = 8;

function AllLink({ href }: { href: string }) {
  const { t } = useTranslation();
  return <Link className="pc-btn pc-btn--ghost pc-btn--sm" href={href}>{t("overview.all")}</Link>;
}

export function MonthPayments({ billing }: { billing: BillingMonth }) {
  const { t } = useTranslation();
  const title = `${t("overview.billing")} · ${monthName(billing.month)}`;
  const rows = [...billing.rows].sort((a, b) => (b.total ?? 0) - (a.total ?? 0)).slice(0, MAX_ROWS);
  return (
    <Section title={title} action={<AllLink href={`/tahsilat?month=${billing.month.slice(0, 7)}`} />}>
      {rows.length === 0 ? <Empty title={t("overview.noBilling")} /> : (
        <Table caption={title} rows={rows} rowKey={(row) => row.orgId} columns={[
          { id: "org", label: t("orgs.col.name"), cell: (row) => <Link className="pc-row-link" href={`/kurumlar/${row.orgId}`}>{row.orgName}</Link> },
          { id: "people", label: t("billing.col.people"), isNumber: true, cell: (row) => row.patientMonths ?? dash },
          { id: "unit", label: t("billing.col.unit"), isNumber: true, cell: (row) => money(row.unitPrice, row.currency) },
          { id: "net", label: t("billing.col.net"), isNumber: true, cell: (row) => money(row.net, row.currency) },
          { id: "vat", label: t("billing.col.vat"), isNumber: true, cell: (row) => money(row.vat, row.currency) },
          { id: "total", label: t("billing.col.total"), isNumber: true, cell: (row) => <strong>{money(row.total, row.currency)}</strong> },
        ]} />
      )}
    </Section>
  );
}

export function RecentLeads({ leads }: { leads: Overview["leads"] }) {
  const { t } = useTranslation();
  return (
    <Section title={t("overview.leads")} action={<AllLink href="/basvurular" />}>
      {leads.length === 0 ? <Empty title={t("overview.noLeads")} /> : (
        <Table caption={t("overview.leads")} rows={leads} rowKey={(lead) => lead.id} columns={[
          { id: "org", label: t("orgs.col.name"), cell: (lead) => <>{lead.orgName}<span className="pc-cell-sub">{lead.contactName}</span></> },
          { id: "date", label: t("leads.date"), cell: (lead) => day(lead.createdAt) },
          { id: "status", label: t("leads.status"), cell: (lead) => t(`leads.state.${lead.status}`) },
        ]} />
      )}
    </Section>
  );
}

export function EndingContracts({ rows }: { rows: EndingContract[] }) {
  const { t } = useTranslation();
  return (
    <Section title={t("overview.ending")} action={<AllLink href="/tahsilat?view=contracts" />}>
      {rows.length === 0 ? <Empty title={t("billing.noEnding")} /> : (
        <Table caption={t("overview.ending")} rows={rows.slice(0, MAX_ROWS)} rowKey={(row) => row.orgId} columns={[
          { id: "org", label: t("orgs.col.name"), cell: (row) => <Link className="pc-row-link" href={`/kurumlar/${row.orgId}`}>{row.orgName}</Link> },
          { id: "end", label: t("create.field.endsOn"), cell: (row) => day(row.endsOn) },
        ]} />
      )}
    </Section>
  );
}

export function RecentGrowth({ growth }: { growth: Growth }) {
  const { t } = useTranslation();
  return (
    <Section title={t("overview.growth")} action={<AllLink href="/buyume" />}>
      <Table caption={t("overview.growth")} rows={growth.months} rowKey={(row) => row.month} columns={[
        { id: "month", label: t("growth.month"), cell: (row) => monthName(row.month) },
        { id: "signups", label: t("growth.signups"), isNumber: true, cell: (row) => row.signups ?? dash },
        { id: "trials", label: t("growth.trialsStarted"), isNumber: true, cell: (row) => row.trialsStarted ?? dash },
        { id: "converted", label: t("growth.trialsConverted"), isNumber: true, cell: (row) => row.trialsConverted ?? dash },
        { id: "cancelled", label: t("growth.cancellations"), isNumber: true, cell: (row) => row.cancellations ?? dash },
      ]} />
    </Section>
  );
}
