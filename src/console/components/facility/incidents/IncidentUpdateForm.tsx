import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { addIncidentUpdate } from "../../../services/facility/incidents";
import { INCIDENT_LIMITS, type IncidentDetail, type IncidentNotified } from "../../../types/facilityGaps2";
import { Button } from "../../ui/Button";
import { OrgErrorNotice } from "../../ui/states";
import { NotifiedChecks } from "./NotifiedChecks";

/** A note and / or more people told, on an open incident. */
interface IncidentUpdateFormProps {
  incident: IncidentDetail;
  /** A further action of the incident (closing it), drawn on the same row as the submit button. */
  extraAction?: ReactNode;
}

export function IncidentUpdateForm({ incident, extraAction }: IncidentUpdateFormProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [body, setBody] = useState("");
  const [notified, setNotified] = useState<IncidentNotified[]>([]);
  const [isEmpty, setIsEmpty] = useState(false);
  const { run, isPending, error, reset } = useOrgAction();
  const submit = async () => {
    if (isPending) return;
    const text = body.trim();
    setIsEmpty(text === "" && notified.length === 0);
    if (text === "" && notified.length === 0) return;
    const result = await run(() => addIncidentUpdate(incident.id, text || null, notified), [facilityKeys.incident(orgId, incident.id), facilityKeys.incidentsOf(orgId)]);
    if (!result.ok) return;
    setBody("");
    setNotified([]);
  };
  return (
    <form
      className="pc-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="pc-field">
        <label className="pc-field__label" htmlFor="incident-update">{t("facility.incidents.update.body")}</label>
        <textarea id="incident-update" className="pc-textarea" rows={2} maxLength={INCIDENT_LIMITS.note} value={body} onChange={(event) => { setBody(event.target.value); setIsEmpty(false); reset(); }} />
        {isEmpty ? <p className="pc-field__error" role="alert">{t("facility.incidents.update.empty")}</p> : null}
      </div>
      <NotifiedChecks idPrefix="incident-update-notified" value={notified} locked={incident.notified} onChange={(value) => { setNotified(value); setIsEmpty(false); }} />
      {error ? <OrgErrorNotice error={error} /> : null}
      <div className="pc-form__actions">
        <Button type="submit" variant="outline" size="sm" isLoading={isPending}>{t("facility.incidents.update.submit")}</Button>
        {extraAction}
      </div>
    </form>
  );
}
