import { useState } from "react";
import { useTranslation } from "react-i18next";
import { incidentFamilyKeys, useIncidentFamilyState } from "../../../hooks/facility/incidentFamilyQueries";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { notifyIncidentFamily, skipIncidentFamily } from "../../../services/facility/incidentFamily";
import type { IncidentFamilyState } from "../../../types/facilityG2bIncidents";
import type { TagTone } from "../../ui/Tag";
import type { IncidentDetail } from "../../../types/facilityGaps2";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/Notice";
import { Tag } from "../../ui/Tag";
import { ConfirmDialog } from "../ConfirmDialog";

/**
 * Telling the family about this incident (§13.5). Drawn only where the facility and the resident have it on; the
 * decision is taken once, by who may take it. What goes out names the resident and nothing of the incident.
 * "Sent" is said only when the server reported that the push was handed over to a phone; until then the tag says
 * it is waiting, and it says so when it reached nobody.
 */
export function IncidentFamilySection({ incident }: { incident: Pick<IncidentDetail, "id" | "residentName"> }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const family = useIncidentFamilyState(orgId, incident.id);
  const [asking, setAsking] = useState<"notify" | "skip" | null>(null);
  const [hasNoRecipients, setHasNoRecipients] = useState(false);
  const state = family.data;
  if (!state || !state.facilityEnabled || !state.residentOn) return null;
  const refresh = [incidentFamilyKeys.state(orgId, incident.id), facilityKeys.incident(orgId, incident.id)] as const;
  const notify = async () => {
    const result = await notifyIncidentFamily(incident.id);
    if (result.ok) setHasNoRecipients(result.data === "no_recipients");
    return result;
  };
  return (
    <section className="pc-g2-section" aria-labelledby="incident-family-title">
      <h3 id="incident-family-title">{t("facility.g2bIncidents.family.title")}</h3>
      <div className="pc-g2b-row">
        <p className="pc-g2-tags">
          <Tag tone={tagTone(state)}>{t(tagKey(state))}</Tag>
          {state.decision ? <span className="pc-caption pc-num">{decidedLine(state, format.dateTime, t("facility.meds.unknownPerson"))}</span> : null}
          {state.delivery === "sent" && state.pushedCount !== null ? <span className="pc-caption pc-num">{t("facility.g2bIncidents.family.sentTo", { count: state.pushedCount })}</span> : null}
        </p>
        {state.canDecide && state.decision === null ? (
          <div className="pc-actions">
            <Button size="sm" variant="ghost" onClick={() => setAsking("skip")}>{t("facility.g2bIncidents.family.skip")}</Button>
            <Button size="sm" variant="outline" onClick={() => setAsking("notify")}>{t("facility.g2bIncidents.family.notify")}</Button>
          </div>
        ) : null}
      </div>
      {state.delivery === "pending" ? <p className="pc-caption">{t("facility.g2bIncidents.family.pendingHint")}</p> : null}
      {state.delivery === "failed" ? <Notice tone="warning">{t("facility.g2bIncidents.family.failedHint")}</Notice> : null}
      {hasNoRecipients ? <Notice tone="info">{t("facility.g2bIncidents.family.noRecipients")}</Notice> : null}
      {asking === "notify" ? (
        <ConfirmDialog title={t("facility.g2bIncidents.family.notifyTitle")} confirmLabel={t("facility.g2bIncidents.family.notify")} isBlocked={state.recipientCount === 0} refresh={refresh} onConfirm={notify} onClose={() => setAsking(null)}>
          <p className="pc-caption">{t("facility.g2bIncidents.family.previewLabel")}</p>
          <p className="pc-g2b-preview">{t("facility.g2bIncidents.family.preview", { name: incident.residentName })}</p>
          <p>{state.recipientCount === 0 ? t("facility.g2bIncidents.family.noRecipients") : t("facility.g2bIncidents.family.recipients", { count: state.recipientCount })}</p>
          <p className="pc-caption">{t("facility.g2bIncidents.family.serverNote")}</p>
        </ConfirmDialog>
      ) : null}
      {asking === "skip" ? (
        <ConfirmDialog title={t("facility.g2bIncidents.family.skipTitle")} confirmLabel={t("facility.g2bIncidents.family.skip")} refresh={refresh} onConfirm={() => skipIncidentFamily(incident.id)} onClose={() => setAsking(null)}>
          <p>{t("facility.g2bIncidents.family.skipBody")}</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}

const DELIVERY_TONE: Record<NonNullable<IncidentFamilyState["delivery"]>, TagTone> = { pending: "warning", sent: "success", failed: "danger" };
/** The decision "sent" without a reported result (a server before the fix) reads "requested", never "sent". */
const tagTone = (state: IncidentFamilyState): TagTone =>
  state.decision === null ? "warning" : state.decision === "skipped" || state.delivery === null ? "neutral" : DELIVERY_TONE[state.delivery];
const tagKey = (state: IncidentFamilyState): string =>
  state.decision === "sent" && state.delivery !== null ? `facility.g2bIncidents.family.delivery.${state.delivery}` : `facility.g2bIncidents.family.decision.${state.decision ?? "none"}`;

const decidedLine = (state: IncidentFamilyState, dateTime: (iso: string) => string, unknown: string): string =>
  [state.decidedAt ? dateTime(state.decidedAt) : null, state.decidedByName ?? unknown].filter((part): part is string => part !== null).join(" · ");
