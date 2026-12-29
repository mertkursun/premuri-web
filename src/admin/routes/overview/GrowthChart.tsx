import { useState } from "react";
import { useTranslation } from "react-i18next";
import { TrendChart, type TrendPoint } from "../../components/chart/TrendChart";
import { Section } from "../../components/Facts";
import { Link } from "../../components/Link";
import { QueryBody } from "../../components/QueryBody";
import { Table } from "../../components/Table";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";

const KINDS = ["users", "orgs", "people", "leads", "trials"] as const;
const RANGES = ["days", "weeks", "months"] as const;
type Kind = (typeof KINDS)[number];
type Range = (typeof RANGES)[number];

/** `admin_growth_series`: oldest first; `previous` is what the equally long time before the first bucket added. */
export interface GrowthSeries {
  buckets: string[];
  series: Record<Kind, { added: number[]; total: number[]; previous: number }>;
}

const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("tr-TR", { ...options, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

const plus = (value: number) => (value > 0 ? "+" : "") + value.toLocaleString("tr-TR");

function Choice<T extends string>({ label, values, value, name, onChange }: {
  label: string; values: readonly T[]; value: T; name: (value: T) => string; onChange: (value: T) => void;
}) {
  return (
    <div className="pc-segment pc-segment--views" role="group" aria-label={label}>
      {values.map((item) => (
        <button key={item} type="button" className="pc-segment__item" aria-pressed={item === value} onClick={() => onChange(item)}>{name(item)}</button>
      ))}
    </div>
  );
}

export function GrowthChart({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const [kind, setKind] = useState<Kind>("users");
  const [range, setRange] = useState<Range>("days");
  const query = useAdminQuery<GrowthSeries>(call, "growth.series", { range });
  const actions = (
    <div className="pc-trend-actions">
      <Choice label={t("growth.range")} values={RANGES} value={range} name={(item) => t(`chart.range.${item}`)} onChange={setRange} />
      <Link className="pc-btn pc-btn--ghost pc-btn--sm" href="/buyume">{t("overview.all")}</Link>
    </div>
  );
  return (
    <Section title={t("overview.growth")} action={actions}>
      <Choice label={t("chart.what")} values={KINDS} value={kind} name={(item) => t(`chart.kind.${item}`)} onChange={setKind} />
      <QueryBody query={query}>{(data) => (data.series ? <Trend data={data} kind={kind} range={range} /> : null)}</QueryBody>
    </Section>
  );
}

function Trend({ data, kind, range }: { data: GrowthSeries; kind: Kind; range: Range }) {
  const { t } = useTranslation();
  const { added, total, previous } = data.series[kind];
  const title = (date: string) => {
    if (range === "months") return format(date, { month: "long", year: "numeric" });
    const start = format(date, { day: "numeric", month: "long", year: "numeric" });
    return range === "weeks" ? t("chart.weekOf", { date: start }) : start;
  };
  const points: TrendPoint[] = data.buckets.map((date, i) => ({
    label: format(date, range === "months" ? { month: "short" } : { day: "numeric", month: "short" }),
    title: i === data.buckets.length - 1 ? `${title(date)} · ${t("chart.running")}` : title(date),
    total: total[i] ?? 0,
    added: added[i] ?? 0,
  }));
  const sum = added.reduce((all, value) => all + value, 0);
  const name = t(`chart.kind.${kind}`);
  const period = t(`chart.range.${range}`);
  return (
    <>
      <p className="pc-trend-lead">
        <span className="pc-trend-lead__value pc-num">{plus(sum)}</span>
        <span>{t("chart.lead", { period, previous: plus(previous) })}</span>
      </p>
      <TrendChart points={points} label={t("chart.label", { name, period })} totalLabel={t("chart.total")} addedLabel={t("chart.added")} />
      <details className="pc-trend-table">
        <summary>{t("chart.table")}</summary>
        <Table caption={t("chart.label", { name, period })} rows={[...points].reverse()} rowKey={(row) => row.title} columns={[
          { id: "when", label: t("chart.when"), cell: (row) => row.title },
          { id: "added", label: t("chart.added"), isNumber: true, cell: (row) => row.added },
          { id: "total", label: t("chart.total"), isNumber: true, cell: (row) => row.total },
        ]} />
      </details>
    </>
  );
}
