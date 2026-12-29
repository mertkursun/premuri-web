import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { Section } from "../../components/Facts";
import { Link } from "../../components/Link";
import { QueryBody } from "../../components/QueryBody";
import { Empty } from "../../components/states";
import { Table } from "../../components/Table";
import { day, money, previousMonth, today } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import { InvoiceTable } from "./InvoiceTable";
import { totalsByCurrency, type BillingMonth, type BillingRow, type EndingContract } from "./model";

export function MonthView({ call, initialMonth }: { call: AdminCall; initialMonth: string | null }) {
  const { t } = useTranslation();
  const [month, setMonth] = useState(initialMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(initialMonth) ? initialMonth : previousMonth());
  const query = useAdminQuery<BillingMonth>(call, "billing.month", { month: `${month}-01` });
  return (
    <section className="pc-card pc-panel" aria-label={t("billing.tab.month")}>
      <div className="pc-panel__bar pc-fields-row">
        <TextField id="billing-month" type="month" label={t("billing.month")} value={month} max={today().slice(0, 7)}
          onChange={(event) => event.target.value && setMonth(event.target.value)} />
      </div>
      <QueryBody query={query}>
        {(data) => (
          <>
            {data.estimated ? <div className="pc-panel__bar"><Notice tone="info">{t("billing.estimate")}</Notice></div> : null}
            {data.rows.length === 0 ? <Empty title={t("billing.empty")} /> : (
              <>
                <InvoiceTable call={call} rows={data.rows} month={data.month} isEstimate={data.estimated} />
                <div className="pc-panel__foot pc-pagebar">
                  <p className="pc-num">
                    {t(data.estimated ? "billing.sumEstimate" : "billing.sum")}: {totalsByCurrency(data.rows).map(([currency, sum]) => money(sum, currency)).join(" + ")}
                  </p>
                </div>
              </>
            )}
          </>
        )}
      </QueryBody>
    </section>
  );
}

export function UnpaidView({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const query = useAdminQuery<{ rows: BillingRow[] }>(call, "billing.unpaid");
  return (
    <section className="pc-card pc-panel" aria-label={t("billing.tab.unpaid")}>
      <QueryBody query={query}>
        {({ rows }) => (rows.length === 0 ? <Empty title={t("billing.noUnpaid")} /> : <InvoiceTable call={call} rows={rows} />)}
      </QueryBody>
    </section>
  );
}

export function ContractsView({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const query = useAdminQuery<{ ending: EndingContract[]; ended: EndingContract[] }>(call, "billing.contracts");
  const list = (title: string, rows: EndingContract[], empty: string) => (
    <Section title={title}>
      {rows.length === 0 ? <Empty title={empty} /> : (
        <Table caption={title} rows={rows} rowKey={(row) => row.orgId} columns={[
          { id: "org", label: t("orgs.col.name"), cell: (row) => <Link className="pc-row-link" href={`/kurumlar/${row.orgId}`}>{row.orgName}</Link> },
          { id: "end", label: t("create.field.endsOn"), cell: (row) => day(row.endsOn) },
          { id: "plan", label: t("contract.plan"), cell: (row) => row.planCode },
        ]} />
      )}
    </Section>
  );
  return (
    <QueryBody query={query}>
      {(data) => (
        <div className="pc-stack">
          {list(t("billing.ending"), data.ending, t("billing.noEnding"))}
          {list(t("billing.ended"), data.ended, t("billing.noEnded"))}
        </div>
      )}
    </QueryBody>
  );
}
