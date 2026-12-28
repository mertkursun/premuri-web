import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { incidentProblems, toIncidentInput, type IncidentDraft, type IncidentField } from "../../../lib/facility/gaps2";
import { linkIncidentConflict, markIncidentMissing } from "../../../services/facility/incidentSuggestions";
import { saveIncident } from "../../../services/facility/incidents";
import "../../../styles/g2bIncidents.css";
import type { Resident } from "../../../types/facility";
import type { IncidentPrefill, IncidentSaveAfter } from "../../../types/facilityG2bIncidents";
import { INCIDENT_KINDS, INCIDENT_LIMITS, INCIDENT_PLACES, INCIDENT_SEVERITIES, type IncidentNotified } from "../../../types/facilityGaps2";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { SelectField } from "../../ui/SelectField";
import { Tag } from "../../ui/Tag";
import { OrgErrorNotice } from "../../ui/states";
import { TextField } from "../../ui/TextField";
import { NotifiedChecks } from "./NotifiedChecks";

const EMPTY: Omit<IncidentDraft, "occurredAt"> = { orgPatientId: "", kind: "", severity: "", placeCode: "", placeNote: "", description: "", actionTaken: "", notified: [] };
/** What a `datetime-local` field holds for a moment, on this computer's clock. */
const toLocalField = (moment: Date): string => new Date(moment.getTime() - moment.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
const localNow = (): string => toLocalField(new Date());
/** A suggestion fills in the kind, the resident and the moment; what happened is written by a person. */
const fromPrefill = (prefill: IncidentPrefill): IncidentDraft => {
  const moment = new Date(prefill.occurredAt);
  return { ...EMPTY, kind: "medication_error", orgPatientId: prefill.orgPatientId, occurredAt: Number.isNaN(moment.getTime()) ? localNow() : toLocalField(moment) };
};

interface IncidentDialogProps {
  residents: readonly Resident[];
  /** Opened from a suggestion (§13.4): prefilled, marked as a draft, and linked to the conflict once saved. */
  draft?: IncidentPrefill;
  onClose: () => void;
  onSaved: (incidentId: string, after: IncidentSaveAfter) => void;
}

/** A new incident. It is never edited afterwards: what is learned later is added as an update. */
export function IncidentDialog({ residents, draft: prefill, onClose, onSaved }: IncidentDialogProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [draft, setDraft] = useState<IncidentDraft>(() => (prefill ? fromPrefill(prefill) : { ...EMPTY, occurredAt: localNow() }));
  /* §13.3: asked, never assumed. It counts only while the kind is "missing". */
  const [isMarkingMissing, setIsMarkingMissing] = useState(false);
  const [isFollowingUp, setIsFollowingUp] = useState(false);
  const client = useQueryClient();
  const [problems, setProblems] = useState<readonly IncidentField[]>([]);
  const { run, isPending, error, reset } = useOrgAction();
  const set = <K extends keyof IncidentDraft>(key: K, value: IncidentDraft[K]) => {
    setDraft((before) => ({ ...before, [key]: value }));
    setProblems((before) => before.filter((field) => field !== key));
    reset();
  };
  const errorOf = (field: IncidentField) => (problems.includes(field) ? t(field === "occurredAt" ? "facility.incidents.validation.occurredAt" : "facility.validation.required") : null);
  const choose = (label: string) => ({ value: "", label });
  const submit = async () => {
    if (isBusy) return;
    const found = incidentProblems(draft, new Date());
    setProblems(found);
    if (found.length > 0) return;
    const result = await run(() => saveIncident(draft.orgPatientId, toIncidentInput(draft)), [facilityKeys.incidentsOf(orgId)]);
    if (!result.ok) return;
    /* The incident is saved. What follows it may fail without undoing it: the page says what is left. */
    setIsFollowingUp(true);
    const after = await followUp(result.data);
    setIsFollowingUp(false);
    onClose();
    onSaved(result.data, after);
  };
  const followUp = async (incidentId: string): Promise<IncidentSaveAfter> => {
    let hasMissingFailure = false;
    let unlinkedConflictId: string | null = null;
    if (draft.kind === "missing" && isMarkingMissing) {
      const marked = await markIncidentMissing(incidentId);
      hasMissingFailure = !marked.ok;
      if (marked.ok) void client.invalidateQueries({ queryKey: ["pc", "org", orgId, "facility", "residents"] });
    }
    if (prefill) {
      const linked = await linkIncidentConflict(incidentId, prefill.conflictId);
      if (!linked.ok) unlinkedConflictId = prefill.conflictId;
      void client.invalidateQueries({ queryKey: ["pc", "org", orgId, "facility", "incident-suggestions"] });
    }
    return { hasMissingFailure, unlinkedConflictId };
  };
  const isBusy = isPending || isFollowingUp;
  const listed = residents.map((resident) => ({ value: resident.orgPatientId, label: resident.displayName }));
  /* The resident of a suggestion is offered even where the list of the page does not hold them. */
  const residentOptions = prefill && !listed.some((option) => option.value === prefill.orgPatientId) ? [{ value: prefill.orgPatientId, label: prefill.residentName }, ...listed] : listed;
  return (
    <Dialog title={t("facility.incidents.dialog.title")} onClose={onClose} isLocked={isBusy} isWide>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {prefill ? <p className="pc-g2-tags"><Tag tone="warning">{t("facility.g2bIncidents.suggest.draftBadge")}</Tag></p> : null}
        <div className="pc-pair">
          <SelectField id="incident-resident" label={t("facility.g2.resident")} value={draft.orgPatientId} options={[choose(t("facility.g2.chooseResident")), ...residentOptions]} error={errorOf("orgPatientId")} onChange={(value) => set("orgPatientId", value)} />
          <TextField id="incident-when" type="datetime-local" label={t("facility.incidents.fields.occurredAt")} value={draft.occurredAt} max={localNow()} error={errorOf("occurredAt")} onChange={(event) => set("occurredAt", event.target.value)} />
        </div>
        <div className="pc-pair">
          <SelectField id="incident-kind" label={t("facility.incidents.columns.kind")} value={draft.kind} options={[choose(t("facility.g2.choose")), ...INCIDENT_KINDS.map((value) => ({ value: value as string, label: t(`facility.incidents.kind.${value}`) }))]} error={errorOf("kind")} onChange={(value) => set("kind", value)} />
          <SelectField id="incident-severity" label={t("facility.incidents.columns.severity")} value={draft.severity} options={[choose(t("facility.g2.choose")), ...INCIDENT_SEVERITIES.map((value) => ({ value: value as string, label: t(`facility.incidents.severity.${value}`) }))]} error={errorOf("severity")} onChange={(value) => set("severity", value)} />
        </div>
        {draft.kind === "missing" ? (
          <div className="pc-g2b-ask">
            <div className="pc-check">
              <input id="incident-mark-missing" type="checkbox" checked={isMarkingMissing} aria-describedby="incident-mark-missing-hint" onChange={(event) => setIsMarkingMissing(event.target.checked)} />
              <label htmlFor="incident-mark-missing">{t("facility.g2bIncidents.missing.check")}</label>
            </div>
            <p className="pc-field__hint" id="incident-mark-missing-hint">{t("facility.g2bIncidents.missing.checkHint")}</p>
          </div>
        ) : null}
        <div className="pc-pair">
          <SelectField id="incident-place" label={t("facility.incidents.fields.place")} value={draft.placeCode} options={[choose(t("facility.g2.choose")), ...INCIDENT_PLACES.map((value) => ({ value: value as string, label: t(`facility.incidents.place.${value}`) }))]} error={errorOf("placeCode")} onChange={(value) => set("placeCode", value)} />
          <TextField id="incident-place-note" label={t("facility.incidents.fields.placeNote")} value={draft.placeNote} maxLength={INCIDENT_LIMITS.placeNote} onChange={(event) => set("placeNote", event.target.value)} />
        </div>
        <div className="pc-field">
          <label className="pc-field__label" htmlFor="incident-description">{t("facility.incidents.fields.description")}</label>
          <textarea id="incident-description" className="pc-textarea" rows={4} maxLength={INCIDENT_LIMITS.description} value={draft.description} aria-invalid={problems.includes("description") || undefined} onChange={(event) => set("description", event.target.value)} />
          {problems.includes("description") ? <p className="pc-field__error" role="alert">{t("facility.validation.required")}</p> : null}
        </div>
        <div className="pc-field">
          <label className="pc-field__label" htmlFor="incident-action">{t("facility.incidents.fields.actionTaken")}</label>
          <textarea id="incident-action" className="pc-textarea" rows={2} maxLength={INCIDENT_LIMITS.actionTaken} value={draft.actionTaken} onChange={(event) => set("actionTaken", event.target.value)} />
        </div>
        <NotifiedChecks idPrefix="incident-notified" value={draft.notified as IncidentNotified[]} onChange={(value) => set("notified", value)} />
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isBusy} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isBusy}>{t("facility.incidents.dialog.submit")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
