import { X } from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useGroupDetail } from "../../hooks/orgQueries";
import type { AlertActions } from "../../hooks/useAlertActions";
import { useAlertSource } from "../../hooks/useAlertSource";
import { useOrgScope } from "../../hooks/useOrgScope";
import { alertRecordLink } from "../../lib/alertRecord";
import { nextAction } from "../../lib/alertsModel";
import { alertChipKey, kindOfAlert } from "../../lib/overviewModel";
import { panelFade } from "../../motion";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import { isFacilityAlertKind, type OrgAlert } from "../../types/org";
import { Button } from "../ui/Button";
import { PriorityChip } from "../ui/PriorityChip";
import { LoadError, LoadingState } from "../ui/states";

interface AlertDetailProps {
  alert: OrgAlert;
  actions: AlertActions;
  now: Date;
  nameOf: (userId: string | null) => string;
  onClose: () => void;
}

/** The opened alert. Who is on site comes from the audited group read, so opening it is itself written to the log. */
export function AlertDetail({ alert, actions, now, nameOf, onClose }: AlertDetailProps) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const action = nextAction(alert);
  /* The record the alert came from; until it is read, and when it cannot be, the link goes to the list. */
  const source = useAlertSource(orgId, alert);
  const record = alertRecordLink(alert.kind, source.data ?? null);
  const patient = alert.patientName ?? t(isFacilityAlertKind(alert.kind) ? "alerts.unitAlert" : "alerts.unknownPatient");
  return (
    <motion.section key={alert.id} className="pc-card pc-alert-detail" aria-label={t("alerts.detail")} variants={panelFade} initial="hidden" animate="shown">
      <div className="pc-alert-detail__head">
        <PriorityChip kind={kindOfAlert(alert.kind)} label={t(alertChipKey(alert.kind))} />
        <span className="pc-caption pc-num">{format.ago(alert.occurredAt, now)}</span>
        <button type="button" className="pc-icon-btn" aria-label={t("alerts.close")} onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <h2 className="pc-title">{patient}</h2>
      <p className="pc-caption">{[alert.externalRef, alert.addressLine].filter(Boolean).join(" · ") || t(`alerts.source.${alert.kind}`)}</p>
      <div className="pc-actions">
        {action ? (
          <Button isLoading={actions.pendingId === alert.id} onClick={() => void actions.act(alert.id, action)}>
            {t(`alerts.${action}`)}
          </Button>
        ) : null}
        {alert.status === "open" ? (
          <Button variant="outline" disabled={actions.pendingId === alert.id} onClick={() => void actions.act(alert.id, "resolve")}>
            {t("alerts.resolve")}
          </Button>
        ) : null}
        {alert.groupId ? (
          <ConsoleLink className="pc-btn pc-btn--ghost" to={`${PATHS.patients}/${alert.groupId}`}>
            {t("alerts.openPatient")}
          </ConsoleLink>
        ) : null}
        {record ? (
          <ConsoleLink className="pc-btn pc-btn--ghost" to={record.href}>
            {t(record.labelKey)}
          </ConsoleLink>
        ) : null}
      </div>
      {actions.failedId === alert.id ? <p className="pc-cell-error" role="alert">{t(actions.failedKey)}</p> : null}
      <OnSite groupId={alert.groupId} />
      <Timeline alert={alert} nameOf={nameOf} />
      <p className="pc-caption">{t("alerts.internalNote")}</p>
    </motion.section>
  );
}

function OnSite({ groupId }: { groupId: string | null }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const detail = useGroupDetail(orgId, groupId);
  if (groupId === null) return null;
  if (detail.error) return <LoadError error={detail.error} onRetry={() => void detail.refetch()} />;
  if (!detail.data) return <LoadingState />;
  const visit = detail.data.visits.find((item) => item.status === "open");
  return (
    <dl className="pc-facts">
      <div>
        <dt>{t("alerts.onSite")}</dt>
        <dd className="pc-num">{visit ? t("alerts.insideSince", { name: visit.caregiverName, time: format.time(visit.checkInAt) }) : t("alerts.nobody")}</dd>
      </div>
      {visit ? (
        <div>
          <dt>{t("alerts.distance")}</dt>
          <dd className="pc-num">{visit.checkInDistanceM === null ? t("visit.noDistance") : t("visit.distance", { count: Math.round(visit.checkInDistanceM) })}</dd>
        </div>
      ) : null}
    </dl>
  );
}

function Timeline({ alert, nameOf }: Pick<AlertDetailProps, "alert" | "nameOf">) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const steps = [
    { at: alert.occurredAt, text: t(`alerts.started.${alert.kind}`) },
    ...(alert.acknowledgedAt ? [{ at: alert.acknowledgedAt, text: t("alerts.stepHandled", { name: nameOf(alert.acknowledgedBy) }) }] : []),
    ...(alert.resolvedAt ? [{ at: alert.resolvedAt, text: alert.resolvedBy ? t("alerts.stepResolved", { name: nameOf(alert.resolvedBy) }) : t("alerts.stepResolvedAuto") }] : []),
  ];
  return (
    <section>
      <h3 className="pc-subtitle">{t("alerts.timeline")}</h3>
      <ol className="pc-timeline">
        {steps.map((step) => (
          <li key={step.text}>
            <time className="pc-num" dateTime={step.at}>{format.time(step.at)}</time>
            <span>{step.text}</span>
          </li>
        ))}
      </ol>
      {alert.groupId ? <p className="pc-caption">{t("alerts.audited")}</p> : null}
    </section>
  );
}
