import { UserRound } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useConsents, useIsRegisterTruncated, usePatients, useStaffLinks } from "../../hooks/orgQueries";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useScope } from "../../hooks/useScope";
import { useStaffNames } from "../../hooks/useStaffNames";
import { filterManage, isWaiting, toManageRows, type ConsentLabel, type ManageRow } from "../../lib/manageModel";
import { PATHS } from "../../routes/paths";
import { MAX_ROWS } from "../../services/call";
import { ConsoleLink } from "../../routes/Redirect";
import { DataTable, type Column } from "../ui/DataTable";
import { Notice } from "../ui/Notice";
import { ScopeBar } from "../ui/ScopeBar";
import { SearchField } from "../ui/SearchField";
import { EmptyState, LoadError, LoadingState } from "../ui/states";
import { Tag, type TagTone } from "../ui/Tag";
import { ImportEntry } from "../import/ImportEntry";
import { NewPatientLink } from "./NewPatientLink";

const CONSENT_TONE: Record<ConsentLabel, TagTone> = { granted: "success", attested: "success", pending: "primary", none: "primary", declined: "warning", revoked: "neutral" };

/** The register of patient groups, and with `onlyWaiting` the consent list. Reads no clinical data and writes no audit row. */
export function ManageView({ onlyWaiting }: { onlyWaiting: boolean }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const names = useStaffNames();
  const patients = usePatients(orgId);
  const consents = useConsents(orgId);
  const links = useStaffLinks(orgId);
  const isTruncated = useIsRegisterTruncated(orgId);
  const [query, setQuery] = useState("");
  const [showClosed, setShowClosed] = useState(false);
  const scope = useScope();
  const all = useMemo(() => (patients.data && consents.data && links.data ? toManageRows(patients.data, consents.data, links.data) : null), [patients.data, consents.data, links.data]);
  const error = patients.error ?? consents.error ?? links.error;

  if (!all && error) return <LoadError error={error} onRetry={() => [patients, consents, links].forEach((read) => void read.refetch())} />;
  if (!all) return <LoadingState />;
  if (all.length === 0) return <EmptyState icon={UserRound} title={t("overview.emptyTitle")} body={t("overview.emptyBody")} action={<div className="pc-actions"><NewPatientLink /><ImportEntry kind="patients" /></div>} />;

  const rows = filterManage(all, { query, onlyWaiting, showClosed }).filter((row) => scope.matchesPatient(row.patient.id));
  const columns: Column<ManageRow>[] = [
    {
      id: "patient",
      header: t("overview.col.patient"),
      isRowHeader: true,
      render: ({ patient }) => (patient.groupId ? <ConsoleLink className="pc-row-link" to={`${PATHS.patients}/${patient.groupId}`}>{patient.displayName}</ConsoleLink> : patient.displayName),
    },
    { id: "ref", header: t("manage.ref"), render: ({ patient }) => patient.externalRef ?? t("common.none") },
    /* Drawn only where somebody has an area, so a register without areas keeps its columns. */
    ...(scope.areas.length > 0 ? [{ id: "area", header: t("scope.area"), render: ({ patient }: ManageRow) => scope.areaOf(patient.id) ?? t("common.none") }] : []),
    { id: "address", header: t("manage.address"), render: ({ patient }) => <span className="pc-cell-clip" title={patient.addressLine ?? undefined}>{patient.addressLine ?? t("common.none")}</span> },
    { id: "consent", header: t("manage.consent"), render: (row) => <Tag tone={CONSENT_TONE[row.consent]}>{t(`consent.label.${row.consent}`)}</Tag> },
    { id: "lead", header: t("manage.lead"), render: (row) => (row.leadIds.length > 0 ? row.leadIds.map(names.byMember).join(", ") : t("common.none")) },
    { id: "staff", header: t("manage.staff"), render: (row) => <span className="pc-num">{format.number(row.staffCount)}</span> },
    { id: "created", header: t("manage.created"), render: ({ patient }) => <span className="pc-num">{format.date(patient.createdAt)}</span> },
    { id: "status", header: t("manage.status"), render: ({ patient }) => t(`manage.state.${patient.status}`) },
  ];
  return (
    <section className="pc-card pc-panel" aria-label={t(onlyWaiting ? "manage.consentTitle" : "manage.title")}>
      <div className="pc-panel__bar">
        <SearchField id="manage-search" label={t("manage.search")} value={query} onChange={setQuery} />
        <span className="pc-check">
          <input id="manage-closed" type="checkbox" checked={showClosed} onChange={(event) => setShowClosed(event.target.checked)} />
          <label htmlFor="manage-closed">{t("manage.showClosed")}</label>
        </span>
        <ScopeBar id="manage-scope" scope={scope} />
        <p className="pc-caption pc-num" role="status">{t("manage.count", { count: rows.length })}</p>
      </div>
      {isTruncated ? <Notice tone="info">{t("manage.truncated", { max: format.number(MAX_ROWS) })}</Notice> : null}
      {rows.length > 0 ? (
        <DataTable caption={t("manage.title")} columns={columns} rows={rows} rowKey={(row) => row.patient.id} />
      ) : scope.isFiltering && !query.trim() ? (
        <EmptyState icon={UserRound} title={t("scope.noMatch")} action={<button type="button" className="pc-link" onClick={scope.clear}>{t("scope.clear")}</button>} />
      ) : query.trim() ? (
        <EmptyState icon={UserRound} title={t("manage.noMatch", { query: query.trim() })} action={<button type="button" className="pc-link" onClick={() => setQuery("")}>{t("org.clearSearch")}</button>} />
      ) : (
        <EmptyState icon={UserRound} tone="success" title={t(onlyWaiting && !all.some(isWaiting) ? "manage.noneWaiting" : "manage.noneActive")} />
      )}
    </section>
  );
}
