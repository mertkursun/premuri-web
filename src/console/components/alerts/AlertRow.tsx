import { UserCheck } from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import type { AlertActions } from "../../hooks/useAlertActions";
import { nextAction } from "../../lib/alertsModel";
import type { Formatter } from "../../lib/format";
import { alertChipKey, kindOfAlert } from "../../lib/overviewModel";
import { feedRow } from "../../motion";
import { isFacilityAlertKind, type OrgAlert } from "../../types/org";
import { Button } from "../ui/Button";
import { KindIcon } from "../ui/PriorityChip";

interface AlertRowProps {
  alert: OrgAlert;
  isSelected: boolean;
  isNew: boolean;
  actions: AlertActions;
  format: Formatter;
  now: Date;
  nameOf: (userId: string | null) => string;
  onOpen: () => void;
}

/** One alert: kind and patient open the detail, the action is its own button. No medication name, no place. */
export function AlertRow({ alert, isSelected, isNew, actions, format, now, nameOf, onOpen }: AlertRowProps) {
  const { t } = useTranslation("console");
  const kind = kindOfAlert(alert.kind);
  /* A care home alert may belong to a unit and to no resident: it gets a neutral name, not "patient group". */
  const patient = alert.patientName ?? t(isFacilityAlertKind(alert.kind) ? "alerts.unitAlert" : "alerts.unknownPatient");
  const action = nextAction(alert);
  return (
    <motion.li className="pc-alert" data-selected={isSelected || undefined} data-new={isNew || undefined} layout="position" variants={feedRow} initial={isNew ? "hidden" : false} animate="shown" exit="gone">
      <span className={`pc-alert__icon pc-chip--${kind}`}>
        <KindIcon kind={kind} size={20} />
      </span>
      <div className="pc-alert__text">
        <button type="button" className="pc-row-link pc-alert__open" data-alert={alert.id} aria-current={isSelected || undefined} onClick={onOpen}>
          {t("alerts.rowTitle", { kind: t(alertChipKey(alert.kind)), patient })}
        </button>
        <p className="pc-cell-sub">
          {isNew ? <span className="pc-alert__new">{t("alerts.new")}</span> : null}
          {[alert.externalRef, t(`alerts.source.${alert.kind}`)].filter(Boolean).join(" · ")}
        </p>
        <Handled alert={alert} format={format} nameOf={nameOf} />
        {actions.failedId === alert.id ? <p className="pc-cell-error" role="alert">{t(actions.failedKey)}</p> : null}
      </div>
      <time className="pc-alert__time pc-num" dateTime={alert.occurredAt} title={format.dateTime(alert.occurredAt)}>
        {format.dayTime(alert.occurredAt, now)}
      </time>
      {action ? (
        <Button variant={action === "acknowledge" ? "soft" : "outline"} size="sm" isLoading={actions.pendingId === alert.id} aria-label={t(`alerts.${action}Label`, { name: patient })} onClick={() => void actions.act(alert.id, action)}>
          {t(`alerts.${action}`)}
        </Button>
      ) : null}
    </motion.li>
  );
}

function Handled({ alert, format, nameOf }: Pick<AlertRowProps, "alert" | "format" | "nameOf">) {
  const { t } = useTranslation("console");
  if (alert.status === "open") return null;
  const isResolved = alert.status === "resolved";
  const at = isResolved ? alert.resolvedAt : alert.acknowledgedAt;
  const by = isResolved ? alert.resolvedBy : alert.acknowledgedBy;
  if (!at) return null;
  return (
    <p className="pc-alert__handled pc-num">
      <UserCheck size={14} aria-hidden="true" />
      {by ? t(isResolved ? "alerts.resolvedBy" : "alerts.handledBy", { name: nameOf(by), time: format.time(at) }) : t("alerts.resolvedAuto", { time: format.time(at) })}
    </p>
  );
}
