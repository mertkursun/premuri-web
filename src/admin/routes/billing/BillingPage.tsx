import { useTranslation } from "react-i18next";
import { Link } from "../../components/Link";
import type { AdminCall } from "../../services/call";
import { ContractsView, MonthView, UnpaidView } from "./BillingViews";

const TABS = [
  { id: "month", href: "/tahsilat" },
  { id: "unpaid", href: "/tahsilat?view=unpaid" },
  { id: "contracts", href: "/tahsilat?view=contracts" },
] as const;

export function BillingPage({ call, query }: { call: AdminCall; query: URLSearchParams }) {
  const { t } = useTranslation();
  const view = TABS.find((tab) => tab.id === query.get("view"))?.id ?? "month";
  return (
    <div className="pc-stack">
      <nav className="pc-segment pc-segment--views" aria-label={t("billing.views")}>
        {TABS.map((tab) => (
          <Link key={tab.id} className="pc-segment__item" href={tab.href} aria-current={tab.id === view ? "page" : undefined}>
            {t(`billing.tab.${tab.id}`)}
          </Link>
        ))}
      </nav>
      {view === "month" ? <MonthView call={call} initialMonth={query.get("month")} /> : null}
      {view === "unpaid" ? <UnpaidView call={call} /> : null}
      {view === "contracts" ? <ContractsView call={call} /> : null}
    </div>
  );
}
