import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { Facts, Section } from "../../components/Facts";
import { Link } from "../../components/Link";
import { QueryBody } from "../../components/QueryBody";
import { Empty } from "../../components/states";
import { Table, type Column } from "../../components/Table";
import { dash, dateTime, day, money, today } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";

interface PaymentEvent {
  eventId: string;
  userId: string | null;
  type: string;
  productId: string | null;
  environment: string;
  priceUsd: number | null;
  priceLocal: number | null;
  currency: string | null;
  occurredAt: string;
}

interface Summary {
  grossUsd: number;
  netUsd: number;
  netUnknown: number;
  byCurrency: { currency: string; gross: number }[];
  events: PaymentEvent[];
  ledgerStartsAt: string | null;
}

const monthStart = () => `${today().slice(0, 7)}-01`;

/** Estimates from production events; the ledger holds nothing from before it started. */
export function PaymentsSection({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const [range, setRange] = useState({ from: monthStart(), to: today() });
  const query = useAdminQuery<Summary>(call, "subscriptions.payments", range);
  const date = (name: "from" | "to") => (
    <TextField id={`pay-${name}`} type="date" label={t(`subs.payments.${name}`)} value={range[name]}
      onChange={(event) => event.target.value && setRange((current) => ({ ...current, [name]: event.target.value }))} />
  );
  const columns: Column<PaymentEvent>[] = [
    { id: "at", label: t("subs.payments.col.at"), cell: (e) => dateTime(e.occurredAt) },
    {
      id: "type",
      label: t("subs.payments.col.type"),
      cell: (e) => (e.userId ? <Link className="pc-row-link" href={`/kullanicilar/${e.userId}`}>{e.type}</Link> : e.type),
    },
    { id: "product", label: t("subs.payments.col.product"), cell: (e) => e.productId ?? dash },
    { id: "usd", label: t("subs.payments.col.amount"), isNumber: true, cell: (e) => money(e.priceUsd, "USD") },
    { id: "local", label: t("subs.payments.col.local"), isNumber: true, cell: (e) => money(e.priceLocal, e.currency) },
    { id: "env", label: t("subs.payments.col.env"), cell: (e) => <span className="pc-tag">{e.environment}</span> },
  ];

  return (
    <Section title={t("subs.payments.title")}>
      <div className="pc-actions pc-fields-row">{date("from")}{date("to")}</div>
      <p className="pc-caption">{t("subs.payments.note")}</p>
      <QueryBody query={query}>
        {(data) => (
          <>
            <Facts items={[
              [t("subs.payments.gross"), money(data.grossUsd, "USD")],
              [t("subs.payments.net"), money(data.netUsd, "USD")],
              ...data.byCurrency.map((c) => [t("subs.payments.local", { currency: c.currency }), money(c.gross, c.currency)] as const),
            ]} />
            {data.netUnknown > 0 ? <Notice tone="info">{t("subs.payments.unknownNet", { count: data.netUnknown })}</Notice> : null}
            <p className="pc-caption">
              {data.ledgerStartsAt ? t("subs.payments.since", { date: day(data.ledgerStartsAt) }) : t("subs.payments.emptyLedger")}
            </p>
            {data.events.length === 0 ? <Empty title={t("subs.payments.empty")} /> : (
              <Table caption={t("subs.payments.title")} columns={columns} rows={data.events} rowKey={(e) => e.eventId} />
            )}
          </>
        )}
      </QueryBody>
    </Section>
  );
}
