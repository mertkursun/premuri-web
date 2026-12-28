import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useIncident } from "../../../hooks/facility/gaps2Queries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import type { IncidentDetail, IncidentUpdate } from "../../../types/facilityGaps2";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { Notice } from "../../ui/Notice";
import { LoadError, LoadingState } from "../../ui/states";
import { Tag } from "../../ui/Tag";
import { IncidentCloseDialog } from "./IncidentCloseDialog";
import { IncidentFamilySection } from "./IncidentFamilySection";
import { IncidentUpdateForm } from "./IncidentUpdateForm";
import { MissingStatusAction } from "./MissingStatusAction";
import { SEVERITY_TONES } from "./tones";

/** One incident: what happened, what was done, who was told, and what was added since. Reading it writes an audit row. */
interface IncidentDetailDialogProps {
  incidentId: string;
  /** The status change asked while saving this incident failed (§13.3): the detail says so and offers it again. */
  hasMissingFailure?: boolean;
  onClose: () => void;
}

export function IncidentDetailDialog({ incidentId, hasMissingFailure = false, onClose }: IncidentDetailDialogProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const incident = useIncident(orgId, incidentId);
  const [isClosing, setIsClosing] = useState(false);
  if (isClosing) return <IncidentCloseDialog incidentId={incidentId} onClose={() => setIsClosing(false)} />;
  return (
    <Dialog title={incident.data ? t("facility.incidents.detail.title", { name: incident.data.residentName }) : t("facility.incidents.detail.loading")} onClose={onClose} isWide>
      {!incident.data ? (
        incident.error ? <LoadError error={incident.error} onRetry={() => void incident.refetch()} /> : <LoadingState />
      ) : (
        <IncidentBody incident={incident.data} hasMissingFailure={hasMissingFailure} onCloseIncident={() => setIsClosing(true)} />
      )}
      <div className="pc-dialog__actions">
        <Button variant="ghost" onClick={onClose}>{t("common.close")}</Button>
      </div>
    </Dialog>
  );
}

function IncidentBody({ incident, hasMissingFailure, onCloseIncident }: { incident: IncidentDetail; hasMissingFailure: boolean; onCloseIncident: () => void }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const isOpen = incident.status === "open";
  const isMarkedMissing = incident.updates.some((update) => update.kind === "status_missing");
  return (
    <div className="pc-stack">
      <p className="pc-g2-tags">
        <Tag tone={isOpen ? "warning" : "success"}>{t(`facility.incidents.status.${incident.status}`)}</Tag>
        <Tag tone={SEVERITY_TONES[incident.severity]}>{t(`facility.incidents.severity.${incident.severity}`)}</Tag>
        <Tag>{t(`facility.incidents.kind.${incident.kind}`)}</Tag>
        {incident.notified.map((code) => <Tag key={code} tone="primary">{t(`facility.incidents.notified.${code}`)}</Tag>)}
      </p>
      <p className="pc-caption pc-num">
        {[format.dateTime(incident.occurredAt), incident.unitName, [t(`facility.incidents.place.${incident.placeCode}`), incident.placeNote].filter(Boolean).join(": "), t("facility.incidents.detail.reportedBy", { name: incident.reporterName ?? t("facility.meds.unknownPerson"), source: t(`facility.incidents.source.${incident.source}`) })].filter(Boolean).join(" · ")}
      </p>
      <ul className="pc-g2-cards">
        <li className="pc-g2-card">
          <p className="pc-caption">{t("facility.incidents.fields.description")}</p>
          <p className="pc-g2-card__body">{incident.description}</p>
        </li>
        {incident.actionTaken ? (
          <li className="pc-g2-card">
            <p className="pc-caption">{t("facility.incidents.fields.actionTaken")}</p>
            <p className="pc-g2-card__body">{incident.actionTaken}</p>
          </li>
        ) : null}
        {incident.updates.map((update) => <UpdateCard key={update.id} update={update} />)}
      </ul>
      {isOpen && incident.kind === "missing" ? (
        /* Already set from this incident: the offer would only answer "already", so the state is said instead. */
        isMarkedMissing ? <Notice tone="info">{t("facility.g2bIncidents.missing.marked")}</Notice> : <MissingStatusAction incidentId={incident.id} hasFailed={hasMissingFailure} />
      ) : null}
      <IncidentFamilySection incident={incident} />
      {isOpen ? (
        <section className="pc-g2-section" aria-labelledby="incident-update-title">
          <h3 id="incident-update-title">{t("facility.incidents.update.title")}</h3>
          <IncidentUpdateForm incident={incident} extraAction={incident.canClose ? <Button size="sm" onClick={onCloseIncident}>{t("facility.incidents.close.open")}</Button> : null} />
        </section>
      ) : (
        <Notice tone="info">{t("facility.incidents.detail.closed", { name: incident.closedByName ?? t("facility.meds.unknownPerson"), time: incident.closedAt ? format.dateTime(incident.closedAt) : "" })}</Notice>
      )}
    </div>
  );
}

function UpdateCard({ update }: { update: IncidentUpdate }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  return (
    <li className="pc-g2-card">
      <div className="pc-g2-card__head">
        <strong>{update.actorName ?? t("facility.meds.unknownPerson")}</strong>
        <Tag tone={update.kind === "closed" ? "success" : "neutral"}>{t(`facility.incidents.updateKind.${update.kind}`)}</Tag>
      </div>
      {update.body ? <p className="pc-g2-card__body">{update.body}</p> : null}
      {update.notified.length > 0 ? <p className="pc-caption">{t("facility.incidents.detail.told", { who: update.notified.map((code) => t(`facility.incidents.notified.${code}`)).join(", ") })}</p> : null}
      <p className="pc-caption pc-num">{format.dateTime(update.createdAt)}</p>
    </li>
  );
}
