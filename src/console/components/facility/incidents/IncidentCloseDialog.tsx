import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../../hooks/facility/keys";
import { keys } from "../../../hooks/queryKeys";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { closeIncident } from "../../../services/facility/incidents";
import { INCIDENT_LIMITS } from "../../../types/facilityGaps2";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { OrgErrorNotice } from "../../ui/states";

/** Closing an incident: the note is required, and nothing can be added afterwards. */
export function IncidentCloseDialog({ incidentId, onClose }: { incidentId: string; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [note, setNote] = useState("");
  const [isMissing, setIsMissing] = useState(false);
  const { run, isPending, error, reset } = useOrgAction();
  const submit = async () => {
    if (isPending) return;
    const text = note.trim();
    setIsMissing(text === "");
    if (text === "") return;
    /* The alert of the incident is resolved by the server: the alert lists are refreshed with it. */
    const result = await run(() => closeIncident(incidentId, text), [facilityKeys.incident(orgId, incidentId), facilityKeys.incidentsOf(orgId), keys.alerts(orgId)]);
    if (result.ok) onClose();
  };
  return (
    <Dialog title={t("facility.incidents.close.title")} onClose={onClose} isLocked={isPending}>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="pc-field">
          <label className="pc-field__label" htmlFor="incident-close-note">{t("facility.incidents.close.note")}</label>
          <textarea id="incident-close-note" className="pc-textarea" rows={3} maxLength={INCIDENT_LIMITS.note} value={note} aria-describedby="incident-close-hint" onChange={(event) => { setNote(event.target.value); setIsMissing(false); reset(); }} />
          <p className="pc-field__hint" id="incident-close-hint">{t("facility.incidents.close.hint")}</p>
          {isMissing ? <p className="pc-field__error" role="alert">{t("facility.validation.required")}</p> : null}
        </div>
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t("facility.incidents.close.submit")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
