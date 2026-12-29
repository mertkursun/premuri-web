import { useTranslation } from "react-i18next";
import { Section } from "../../components/Facts";
import { Link } from "../../components/Link";
import { QueryBody } from "../../components/QueryBody";
import { Empty } from "../../components/states";
import { Table, type Column } from "../../components/Table";
import { dateTime } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import type { Campaign, CampaignList } from "./model";
import { Recipients } from "./Recipients";
import { ServerState } from "./ServerState";

export function CampaignListPage({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const query = useAdminQuery<CampaignList>(call, "campaigns.list");
  const columns: Column<Campaign>[] = [
    {
      id: "name",
      label: t("campaigns.col.name"),
      cell: (row) => <Link className="pc-row-link" href={`/kampanyalar/${row.id}`}>{row.name}</Link>,
    },
    { id: "status", label: t("campaigns.col.status"), cell: (row) => <span className="pc-tag">{t(`campaigns.status.${row.status}`)}</span> },
    { id: "sent", label: t("campaigns.counts.sent"), isNumber: true, cell: (row) => row.counts.sent },
    { id: "failed", label: t("campaigns.counts.failed"), isNumber: true, cell: (row) => row.counts.failed },
    { id: "created", label: t("campaigns.col.created"), isNumber: true, cell: (row) => dateTime(row.createdAt) },
  ];
  return (
    <>
      <Section title={t("campaigns.title")}>
        <p>{t("campaigns.lead")}</p>
        <QueryBody query={query}>
          {({ rows, sending }) => (
            <>
              <ServerState sending={sending} />
              {rows.length === 0 ? <Empty title={t("campaigns.empty")} /> : (
                <Table caption={t("campaigns.title")} columns={columns} rows={rows} rowKey={(row) => row.id} />
              )}
            </>
          )}
        </QueryBody>
        <div className="pc-dialog__actions">
          <Link className="pc-btn pc-btn--primary" href="/kampanyalar/yeni">{t("campaigns.new")}</Link>
        </div>
      </Section>
      <Recipients call={call} />
    </>
  );
}
