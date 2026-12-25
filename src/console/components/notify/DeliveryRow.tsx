import { CircleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import type { OverviewKind } from "../../lib/overviewModel";
import { PATHS, withQuery } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import type { Delivery, NotifyKind } from "../../types/notify";
import { canOpen } from "../shell/menu";
import { PriorityChip } from "../ui/PriorityChip";
import { Tag } from "../ui/Tag";

/** The chip of the alert list where the kind has one; the two kinds without an alert get a plain tag. */
const CHIP: Partial<Record<NotifyKind, OverviewKind>> = { sos: "sos", checkin_missed: "checkin", visit_missed: "visit", dose_late: "dose", stock_low: "stock", consent_change: "consent" };
type LinkKind = "alert" | "alerts" | "consent" | "staff" | "billing";

/** Where a row leads: the alert itself, or the page of a summary. */
function linkOf(delivery: Delivery): { kind: LinkKind; href: string } {
  if (delivery.alertId) return { kind: "alert", href: withQuery(PATHS.alerts, { id: delivery.alertId }) };
  if (delivery.kind === "consent_change") return { kind: "consent", href: withQuery(PATHS.home, { view: "consent" }) };
  if (delivery.kind === "invite_expiring") return { kind: "staff", href: PATHS.staff };
  if (delivery.kind === "contract_ending") return { kind: "billing", href: PATHS.billing };
  return { kind: "alerts", href: PATHS.alerts };
}

/** One delivery: the kind, a summary without a name, a medicine or a place, how it was sent, and where to look. */
export function DeliveryRow({ delivery, isNew, onNavigate }: { delivery: Delivery; isNew: boolean; onNavigate: () => void }) {
  const { t } = useTranslation("console");
  const { format, role } = useOrgScope();
  const chip = CHIP[delivery.kind];
  const summary = t(`notify.center.summary.${delivery.kind}`, { count: delivery.alertCount });
  const link = linkOf(delivery);
  const canFollow = canOpen(link.href.split("?")[0] ?? link.href, role);
  return (
    <li className="pc-delivery" data-new={isNew || undefined}>
      <div className="pc-delivery__head">
        {chip ? <PriorityChip kind={chip} /> : <Tag>{t(`notify.kind.${delivery.kind}`)}</Tag>}
        {isNew ? <Tag tone="primary">{t("notify.center.new")}</Tag> : null}
      </div>
      <p className="pc-delivery__summary">{summary}</p>
      <p className="pc-caption pc-num">{t("notify.center.meta", { step: delivery.step, channel: t(`notify.channel.${delivery.channel}`), time: format.dayTime(delivery.sentAt) })}</p>
      {delivery.status === "skipped_quiet" ? <p className="pc-caption">{t("notify.center.status.skipped_quiet")}</p> : null}
      {delivery.status === "failed" ? (
        <p className="pc-delivery__failed">
          <CircleAlert size={14} aria-hidden="true" />
          {t("notify.center.status.failed")}
        </p>
      ) : null}
      {canFollow ? (
        <ConsoleLink className="pc-delivery__link" to={link.href} aria-label={t("notify.center.openLabel", { action: t(`notify.center.open.${link.kind}`), summary })} onClick={onNavigate}>
          {t(`notify.center.open.${link.kind}`)}
        </ConsoleLink>
      ) : null}
    </li>
  );
}
