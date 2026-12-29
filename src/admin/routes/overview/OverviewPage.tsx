import { useTranslation } from "react-i18next";
import { Link } from "../../components/Link";
import { QueryBody } from "../../components/QueryBody";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import type { PrivacySummary } from "../privacy/model";
import { problemCount, type SystemHealth } from "../system/model";

interface Overview {
  newLeads: number;
  endingContracts: number;
  unpaidInvoices: number;
}

const CARDS = [
  { id: "newLeads", href: "/basvurular?status=new" },
  { id: "endingContracts", href: "/tahsilat?view=contracts" },
  { id: "unpaidInvoices", href: "/tahsilat?view=unpaid" },
] as const;

export function OverviewPage({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const query = useAdminQuery<Overview>(call, "overview.get");
  // PRD: the overview also warns about the system; if that read fails, the screen itself says so
  const system = useAdminQuery<SystemHealth>(call, "system.get");
  // AP37: a KVKK request within a week of its date, or past it
  const privacy = useAdminQuery<PrivacySummary>(call, "privacy.summary");
  const due = privacy.data?.open === undefined ? null : privacy.data.dueSoon + privacy.data.overdue;
  const problems = system.data?.jobs !== undefined ? problemCount(system.data) : null;
  return (
    <QueryBody query={query}>
      {(data) => (
        <div className="pc-kpis">
          {CARDS.map((card) => (
            <Link key={card.id} className="pc-card pc-kpi" href={card.href}>
              <span className="pc-kpi__label">{t(`overview.${card.id}`)}</span>
              <span className="pc-kpi__value pc-num">{data[card.id]}</span>
              <span className="pc-kpi__note">{t(data[card.id] === 0 ? "overview.nothing" : "overview.look")}</span>
            </Link>
          ))}
          {due === null ? null : (
            <Link className="pc-card pc-kpi" href="/basvurular-kvkk">
              <span className="pc-kpi__label">{t("overview.privacy")}</span>
              <span className="pc-kpi__value pc-num">{due}</span>
              <span className="pc-kpi__note">{t(due === 0 ? "overview.nothing" : "overview.look")}</span>
            </Link>
          )}
          {problems === null ? null : (
            <Link className="pc-card pc-kpi" href="/sistem">
              <span className="pc-kpi__label">{t("overview.system")}</span>
              <span className="pc-kpi__value pc-num">{problems}</span>
              <span className="pc-kpi__note">{t(problems === 0 ? "overview.nothing" : "overview.look")}</span>
            </Link>
          )}
        </div>
      )}
    </QueryBody>
  );
}
