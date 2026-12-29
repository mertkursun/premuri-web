import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Notice } from "../../../console/components/ui/Notice";
import { QueryBody } from "../../components/QueryBody";
import { SelectField } from "../../components/SelectField";
import { Empty } from "../../components/states";
import { Table } from "../../components/Table";
import { day } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import { LeadDialog } from "./LeadDialog";
import { LEAD_STATUSES, type Lead } from "./model";

export function LeadsPage({ call, initialStatus }: { call: AdminCall; initialStatus: string | null }) {
  const { t } = useTranslation();
  const query = useAdminQuery<{ leads: Lead[] }>(call, "leads.list");
  const [status, setStatus] = useState(LEAD_STATUSES.find((s) => s === initialStatus) ?? "");
  const [openId, setOpenId] = useState<string | null>(null);
  const open = query.data?.leads.find((lead) => lead.id === openId);
  return (
    <section className="pc-card pc-panel" aria-label={t("leads.title")}>
      <div className="pc-panel__bar pc-fields-row" role="group" aria-label={t("common.filters")}>
        <SelectField id="leads-status" label={t("leads.status")} value={status} onChange={(value) => setStatus(value as typeof status)}
          options={[{ value: "", label: t("common.all") }, ...LEAD_STATUSES.map((value) => ({ value, label: t(`leads.state.${value}`) }))]} />
      </div>
      <QueryBody query={query}>
        {({ leads }) => {
          const rows = leads.filter((lead) => status === "" || lead.status === status);
          if (leads.length === 0) return <Empty title={t("leads.empty")} />;
          if (rows.length === 0) return <Notice tone="info">{t("common.noMatch")}</Notice>;
          return (
            <Table caption={t("leads.title")} rows={rows} rowKey={(lead) => lead.id} columns={[
              { id: "org", label: t("orgs.col.name"), cell: (lead) => <button type="button" className="pc-link pc-link--strong" onClick={() => setOpenId(lead.id)}>{lead.orgName}</button> },
              { id: "contact", label: t("leads.contact"), cell: (lead) => <>{lead.contactName}<span className="pc-cell-sub">{lead.email}</span></> },
              { id: "type", label: t("orgs.col.type"), cell: (lead) => t(`orgs.type.${lead.orgType}`) },
              { id: "date", label: t("leads.date"), cell: (lead) => day(lead.createdAt) },
              { id: "status", label: t("leads.status"), cell: (lead) => <span className="pc-tag">{t(`leads.state.${lead.status}`)}</span> },
              { id: "note", label: t("leads.note"), cell: (lead) => <span className="pc-cell-wrap">{lead.note}</span> },
            ]} />
          );
        }}
      </QueryBody>
      {open ? <LeadDialog call={call} lead={open} onClose={() => setOpenId(null)} /> : null}
    </section>
  );
}
