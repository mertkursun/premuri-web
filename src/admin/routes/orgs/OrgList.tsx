import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FilterSelect } from "../../../console/components/ui/FilterSelect";
import { Notice } from "../../../console/components/ui/Notice";
import { SearchField } from "../../../console/components/ui/SearchField";
import { Link } from "../../components/Link";
import { QueryBody } from "../../components/QueryBody";
import { Empty } from "../../components/states";
import { Table, type Column } from "../../components/Table";
import { dash, day, money } from "../../format";
import { useLocationParts } from "../../router";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import { isModeMismatch, ORG_TYPES, STATE_TONE, type OrgSummary } from "./model";

const NO_FILTERS = { search: "", type: "", state: "", demo: "" };
type Filters = typeof NO_FILTERS;

const matches = (org: OrgSummary, { search, type, state, demo }: Filters) =>
  org.name.toLocaleLowerCase("tr").includes(search.trim().toLocaleLowerCase("tr"))
  && (type === "" || (type === "none" ? org.orgType === null : org.orgType === type))
  && (state === "" || org.contractState === state)
  && (demo === "" || org.isDemo === (demo === "only"));

export function OrgList({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const query = useAdminQuery<{ orgs: OrgSummary[] }>(call, "orgs.list");
  const isDeleted = useLocationParts().query.has("silindi");
  const [filters, setFilters] = useState(NO_FILTERS);
  const change = (patch: Partial<Filters>) => setFilters((current) => ({ ...current, ...patch }));
  const options = (values: readonly string[], label: (value: string) => string) => values.map((value) => ({ value, label: label(value) }));

  const columns: Column<OrgSummary>[] = [
    {
      id: "name",
      label: t("orgs.col.name"),
      cell: (org) => (
        <>
          <Link className="pc-row-link" href={`/kurumlar/${org.id}`}>{org.name}</Link>
          {org.isDemo ? <> <span className="pc-tag pc-tag--primary">{t("orgs.demo")}</span></> : null}
          <span className="pc-cell-sub">{org.legalName}</span>
        </>
      ),
    },
    {
      id: "type",
      label: t("orgs.col.type"),
      cell: (org) => (
        <>
          {org.orgType ? t(`orgs.type.${org.orgType}`) : dash}
          {isModeMismatch(org) ? <span className="pc-cell-sub pc-cell-warning">{t("orgs.mismatchShort")}</span> : null}
        </>
      ),
    },
    { id: "mode", label: t("orgs.col.mode"), cell: (org) => t(org.facilityMode ? "orgs.on" : "orgs.off") },
    { id: "state", label: t("orgs.col.state"), cell: (org) => <span className={STATE_TONE[org.contractState]}>{t(`orgs.state.${org.contractState}`)}</span> },
    { id: "ends", label: t("orgs.col.ends"), isNumber: true, cell: (org) => (org.endsOn ? day(org.endsOn) : t("orgs.openEnded")) },
    { id: "staff", label: t("orgs.col.staff"), isNumber: true, cell: (org) => `${org.activeStaff} / ${org.seatLimit ?? dash}` },
    { id: "people", label: t("orgs.col.people"), isNumber: true, cell: (org) => org.personCount },
    { id: "last", label: t("orgs.col.lastMonth"), isNumber: true, cell: (org) => money(org.lastMonth?.total, org.lastMonth?.currency) },
  ];

  return (
    <div className="pc-stack">
      <div className="pc-pagebar"><span /><Link className="pc-btn pc-btn--primary pc-btn--md" href="/kurumlar/yeni">{t("orgs.new")}</Link></div>
      {isDeleted ? <Notice tone="success">{t("org.delete.done")}</Notice> : null}
      <section className="pc-card pc-panel" aria-label={t("orgs.title")}>
        <div className="pc-panel__bar" role="group" aria-label={t("common.filters")}>
          <SearchField id="org-search" label={t("orgs.search")} value={filters.search} onChange={(search) => change({ search })} />
          <FilterSelect id="org-type" label={t("orgs.col.type")} value={filters.type} allLabel={t("common.all")} onChange={(type) => change({ type: type ?? "" })}
            options={options([...ORG_TYPES, "none"], (v) => t(`orgs.type.${v}`))} />
          <FilterSelect id="org-state" label={t("orgs.col.state")} value={filters.state} allLabel={t("common.all")} onChange={(state) => change({ state: state ?? "" })}
            options={options(["active", "grace", "ended"], (v) => t(`orgs.state.${v}`))} />
          <FilterSelect id="org-demo" label={t("orgs.demo")} value={filters.demo} allLabel={t("common.all")} onChange={(demo) => change({ demo: demo ?? "" })}
            options={options(["hide", "only"], (v) => t(`orgs.demoFilter.${v}`))} />
        </div>
        <QueryBody query={query}>
          {({ orgs }) => {
            const rows = orgs.filter((org) => matches(org, filters));
            if (orgs.length === 0) return <Empty title={t("orgs.empty")} />;
            if (rows.length === 0) return <Notice tone="info">{t("common.noMatch")}</Notice>;
            return <Table caption={t("orgs.title")} columns={columns} rows={rows} rowKey={(org) => org.id} />;
          }}
        </QueryBody>
      </section>
    </div>
  );
}
