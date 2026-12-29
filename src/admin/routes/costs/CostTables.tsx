import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { Link } from "../../components/Link";
import { Section } from "../../components/Facts";
import { Table, type Column } from "../../components/Table";
import { Empty } from "../../components/states";
import { day, shortId } from "../../format";
import { estimateText } from "./estimateText";
import type { CostReport, Price, Usage } from "./model";

function usageColumns<T extends Usage>(t: TFunction, prices: readonly Price[]): Column<T>[] {
  return [
    { id: "sms", label: t("costs.item.sms"), cell: (row) => row.sms ?? 0, isNumber: true },
    { id: "call", label: t("costs.item.call"), cell: (row) => row.call ?? 0, isNumber: true },
    { id: "ai", label: t("costs.item.ai_request"), cell: (row) => row.ai_request ?? 0, isNumber: true },
    { id: "estimate", label: t("costs.estimate"), cell: (row) => estimateText(t, row, prices), isNumber: true },
  ];
}

export function OrgUsage({ report }: { report: CostReport }) {
  const { t } = useTranslation();
  const columns: Column<CostReport["orgs"][number]>[] = [
    { id: "org", label: t("costs.org"), cell: (row) => <Link className="pc-link" href={`/kurumlar/${row.orgId}`}>{row.name}</Link> },
    ...usageColumns<CostReport["orgs"][number]>(t, report.prices),
  ];
  return (
    <Section title={t("costs.byOrg")}>
      {report.orgs.length === 0 ? <Empty title={t("costs.noUsage")} /> : <Table caption={t("costs.byOrg")} columns={columns} rows={report.orgs} rowKey={(row) => row.orgId} />}
    </Section>
  );
}

export function AccountUsage({ report }: { report: CostReport }) {
  const { t } = useTranslation();
  const columns: Column<CostReport["accounts"][number]>[] = [
    { id: "account", label: t("costs.account"), cell: (row) => <Link className="pc-link" href={`/kullanicilar/${row.userId}`}>{shortId(row.userId)}</Link> },
    ...usageColumns<CostReport["accounts"][number]>(t, report.prices),
  ];
  return (
    <Section title={t("costs.byAccount")}>
      <p className="pc-caption">{t("costs.byAccountNote")}</p>
      {report.accounts.length === 0 ? <Empty title={t("costs.noUsage")} /> : <Table caption={t("costs.byAccount")} columns={columns} rows={report.accounts} rowKey={(row) => row.userId} />}
    </Section>
  );
}

export function DailyUsage({ days }: { days: CostReport["days"] }) {
  const { t } = useTranslation();
  const columns: Column<CostReport["days"][number]>[] = [
    { id: "day", label: t("costs.day"), cell: (row) => day(row.day) },
    { id: "sms", label: t("costs.item.sms"), cell: (row) => row.sms, isNumber: true },
    { id: "call", label: t("costs.item.call"), cell: (row) => row.calls, isNumber: true },
  ];
  return (
    <Section title={t("costs.byDay")}>
      <p className="pc-caption">{t("costs.byDayNote")}</p>
      {days.length === 0 ? <Empty title={t("costs.noRollup")} /> : <Table caption={t("costs.byDay")} columns={columns} rows={days} rowKey={(row) => row.day} />}
    </Section>
  );
}
