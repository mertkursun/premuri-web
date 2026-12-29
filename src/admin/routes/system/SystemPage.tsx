import { useTranslation } from "react-i18next";
import { Notice } from "../../../console/components/ui/Notice";
import { Facts, Section } from "../../components/Facts";
import { QueryBody } from "../../components/QueryBody";
import { Table, type Column } from "../../components/Table";
import { Empty } from "../../components/states";
import { dash, dateTime } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import { deliveryRate, STATE_TAG, type Job, type SystemHealth } from "./model";

const LINKS = [
  { id: "supabase", href: "https://supabase.com/dashboard/project/_/logs/edge-logs" },
  { id: "sentry", href: "https://sentry.io/" },
] as const;

const percent = new Intl.NumberFormat("tr-TR", { style: "percent", maximumFractionDigits: 1 });

function Jobs({ jobs }: { jobs: Job[] | null }) {
  const { t } = useTranslation();
  if (!jobs || jobs.length === 0) return <Empty title={t("system.noJobs")} />;
  const columns: Column<Job>[] = [
    { id: "name", label: t("system.job"), cell: (job) => job.name },
    { id: "schedule", label: t("system.schedule"), cell: (job) => <code>{job.schedule}</code> },
    { id: "state", label: t("system.status"), cell: (job) => <span className={STATE_TAG[job.state]}>{t(`system.state.${job.state}`)}</span> },
    { id: "last", label: t("system.lastRun"), cell: (job) => dateTime(job.lastStartedAt) },
    { id: "success", label: t("system.lastSuccess"), cell: (job) => dateTime(job.lastSuccessAt) },
    { id: "failures", label: t("system.failures"), cell: (job) => job.failures24h, isNumber: true },
  ];
  return <Table caption={t("system.jobs")} columns={columns} rows={jobs} rowKey={(job) => job.name} />;
}

function Push({ push }: { push: SystemHealth["push"] }) {
  const { t } = useTranslation();
  const rate = push ? deliveryRate(push.sos) : null;
  const statuses = (counts: Record<string, number> | undefined) => {
    const parts = Object.entries(counts ?? {}).map(([status, n]) => `${t(`system.delivery.${status}`)}: ${n}`);
    return parts.length === 0 ? t("system.nothingSent") : parts.join(", ");
  };
  return (
    <Section title={t("system.push")}>
      <Facts
        items={[
          [t("system.sosRate"), rate === null ? dash : percent.format(rate)],
          [t("system.sos"), statuses(push?.sos)],
          [t("system.nudges"), statuses(push?.nudges)],
        ]}
      />
      <p className="pc-caption">{t("system.pushScope")}</p>
    </Section>
  );
}

export function SystemPage({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const query = useAdminQuery<SystemHealth>(call, "system.get");
  return (
    <QueryBody query={query}>
      {(data) => (
        <div className="pc-stack">
          {data.takenAt === null ? <Notice tone="error">{t("system.noSnapshot")}</Notice> : null}
          {data.takenAt !== null && data.isStale ? <Notice tone="error">{t("system.stale", { at: dateTime(data.takenAt) })}</Notice> : null}
          <Section title={t("system.jobs")}>
            <p className="pc-caption">{t("system.sqlNote")}</p>
            {data.takenAt === null ? null : <p className="pc-caption">{t("system.takenAt", { at: dateTime(data.takenAt) })}</p>}
            <Jobs jobs={data.jobs} />
          </Section>
          <Section title={t("system.errors")}>
            <p>{data.http ? t("system.http", { failed: data.http.failed, total: data.http.total }) : t("system.httpUnknown")}</p>
            <p className="pc-caption">{t("system.httpScope")}</p>
            <p>
              {LINKS.map((link) => (
                <a key={link.id} className="pc-btn pc-btn--ghost pc-btn--sm" href={link.href} target="_blank" rel="noreferrer">{t(`system.link.${link.id}`)}</a>
              ))}
            </p>
          </Section>
          <Push push={data.push} />
          <Section title={t("system.flags")}>
            <Facts items={Object.entries(data.flags).map(([name, value]) => [name, value ?? t("system.notSet")] as const)} />
            <p className="pc-caption">{t("system.flagsNote")}</p>
          </Section>
        </div>
      )}
    </QueryBody>
  );
}
