import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { Facts, Section } from "../../components/Facts";
import { Link } from "../../components/Link";
import { Empty } from "../../components/states";
import { Table } from "../../components/Table";
import { dash, day, money, monthName } from "../../format";
import { isModeMismatch, STATE_TONE, type OrgDetail } from "./model";

export function SummarySection({ org }: { org: OrgDetail }) {
  const { t } = useTranslation();
  return (
    <Section title={t("org.summary")}>
      <Facts items={[
        [t("create.field.legalName"), org.legalName],
        [t("create.field.taxId"), org.taxId ?? dash],
        [t("create.field.contactEmail"), org.contactEmail],
        [t("orgs.col.state"), <span key="state" className={STATE_TONE[org.contractState]}>{t(`orgs.state.${org.contractState}`)}</span>],
        [t("orgs.col.staff"), `${org.activeStaff} / ${org.seatLimit ?? dash}`],
        [t("orgs.col.consented"), org.consentedCount],
        [t("org.created"), day(org.createdAt)],
        [t("org.dpa"), org.dpaAcceptedAt ? day(org.dpaAcceptedAt) : t("org.notAccepted")],
        [t("org.carerStep"), org.carerStepFrom ? t("org.since", { date: day(org.carerStepFrom) }) : t("org.notRequired")],
      ]} />
    </Section>
  );
}

export function ModeSection({ org, onToggle }: { org: OrgDetail; onToggle: () => void }) {
  const { t } = useTranslation();
  return (
    <Section title={t("org.mode")}>
      <p>{t(org.facilityMode ? "org.modeOn" : "org.modeOff")}</p>
      {!org.facilityEnabled ? <Notice tone="info">{t("org.modeGlobalOff")}</Notice> : null}
      {isModeMismatch(org) ? <Notice tone="info">{t("org.mismatch")}</Notice> : null}
      <div className="pc-actions">
        <Button variant="outline" disabled={org.isDemo} onClick={onToggle}>{t(org.facilityMode ? "org.turnOff" : "org.turnOn")}</Button>
      </div>
    </Section>
  );
}

export function ContractsSection({ org, onAdd }: { org: OrgDetail; onAdd: () => void }) {
  const { t } = useTranslation();
  const price = (value: number | null, currency: string) => (value === null ? t("contract.planPrice") : money(value, currency));
  return (
    <Section title={t("org.contracts")}>
      {org.contracts.length === 0 ? <Empty title={t("org.noContract")} /> : (
        <Table caption={t("org.contracts")} rows={org.contracts} rowKey={(row) => row.id} columns={[
          { id: "start", label: t("create.field.startsOn"), cell: (c) => day(c.startsOn) },
          { id: "end", label: t("create.field.endsOn"), cell: (c) => (c.endsOn ? day(c.endsOn) : t("orgs.openEnded")) },
          { id: "plan", label: t("contract.plan"), cell: (c) => `${c.planCode} · ${c.currency}` },
          { id: "patient", label: t("create.field.patientPrice"), isNumber: true, cell: (c) => price(c.patientPrice, c.currency) },
          { id: "seat", label: t("create.field.seatPrice"), isNumber: true, cell: (c) => price(c.seatPrice, c.currency) },
          { id: "limit", label: t("create.field.seatLimit"), isNumber: true, cell: (c) => c.seatLimit },
          { id: "grace", label: t("create.field.graceDays"), isNumber: true, cell: (c) => c.graceDays },
        ]} />
      )}
      <div className="pc-actions"><Button variant="outline" disabled={org.isDemo} onClick={onAdd}>{t("contract.new")}</Button></div>
    </Section>
  );
}

export function InvoicesSection({ org }: { org: OrgDetail }) {
  const { t } = useTranslation();
  return (
    <Section title={t("org.invoices")}>
      {org.invoices.length === 0 ? <Empty title={t("org.noInvoice")} /> : (
        <Table caption={t("org.invoices")} rows={org.invoices} rowKey={(row) => row.month} columns={[
          { id: "month", label: t("billing.month"), cell: (i) => <Link className="pc-row-link" href={`/tahsilat?month=${i.month.slice(0, 7)}`}>{monthName(i.month)}</Link> },
          { id: "amount", label: t("billing.col.total"), isNumber: true, cell: (i) => money(i.amount, i.currency) },
          { id: "no", label: t("billing.col.invoiceNo"), cell: (i) => i.invoiceNo ?? dash },
          { id: "invoiced", label: t("billing.col.invoicedAt"), cell: (i) => day(i.invoicedAt) },
          { id: "paid", label: t("billing.col.paidAt"), cell: (i) => day(i.paidAt) },
        ]} />
      )}
    </Section>
  );
}
