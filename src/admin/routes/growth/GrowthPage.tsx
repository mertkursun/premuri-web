import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Section } from "../../components/Facts";
import { QueryBody } from "../../components/QueryBody";
import { Table, type Column } from "../../components/Table";
import { dash, day, monthName } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import { conversion, type Growth, type GrowthMonth } from "./model";

const RANGES = [6, 12] as const;

/** AP38: monthly totals; a month without a source shows a dash, never zero. */
export function GrowthPage({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const [months, setMonths] = useState<number>(RANGES[0]);
  const query = useAdminQuery<Growth>(call, "growth.get", { months });
  const count = (id: keyof Omit<GrowthMonth, "month">): Column<GrowthMonth> => ({
    id,
    label: t(`growth.${id}`),
    isNumber: true,
    cell: (row) => row[id] ?? dash,
  });
  const columns: Column<GrowthMonth>[] = [
    { id: "month", label: t("growth.month"), cell: (row) => monthName(row.month) },
    count("signups"),
    count("trialsStarted"),
    count("trialsConverted"),
    {
      id: "rate",
      label: t("growth.rate"),
      isNumber: true,
      cell: (row) => {
        const rate = conversion(row.trialsStarted, row.trialsConverted);
        return rate === null ? dash : `%${rate}`;
      },
    },
    count("cancellations"),
    count("referrals"),
  ];
  return (
    <div className="pc-stack">
      <div className="pc-segment" role="group" aria-label={t("growth.range")}>
        {RANGES.map((value) => (
          <button key={value} type="button" className="pc-segment__item" aria-pressed={months === value} onClick={() => setMonths(value)}>
            {t("growth.months", { count: value })}
          </button>
        ))}
      </div>
      <QueryBody query={query}>
        {(data) => (
          <Section title={t("growth.title")}>
            <Table caption={t("growth.title")} columns={columns} rows={data.months} rowKey={(row) => row.month} />
            <p className="pc-caption">{data.metricsSince ? t("growth.metricsSince", { date: day(data.metricsSince) }) : t("growth.noMetrics")}</p>
            <p className="pc-caption">{data.ledgerSince ? t("growth.ledgerSince", { date: day(data.ledgerSince) }) : t("growth.noLedger")}</p>
            <p className="pc-caption">{t("growth.note")}</p>
          </Section>
        )}
      </QueryBody>
    </div>
  );
}
