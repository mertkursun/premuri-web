import { CircleAlert } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { keys } from "../../hooks/queryKeys";
import { useFocusFirstError } from "../../hooks/useFocusFirstError";
import { useNow } from "../../hooks/useNow";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { checkCorrection, correctionPatch, earliestCheckIn, MAX_BACKDATE_DAYS, MAX_VISIT_HOURS, REASON_MAX, refusedTimes, toCorrection, toLocalInput, type CorrectionDraft, type CorrectionErrors } from "../../lib/visitsModel";
import { correctVisit, fetchVisit } from "../../services/visits";
import type { OrgVisit } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";

/** Old values stay readable, new ones are typed, the reason is required (DESIGN-CONSOLE §8.12). */
export function CorrectionDialog({ visit, onClose }: { visit: OrgVisit; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId, timeZone, format } = useOrgScope();
  const [draft, setDraft] = useState<CorrectionDraft>(() => toCorrection(visit, timeZone));
  const [errors, setErrors] = useState<CorrectionErrors>({});
  const { formRef, focusFirstError } = useFocusFirstError();
  const action = useOrgAction();
  const latest = toLocalInput(useNow().toISOString(), timeZone);
  const earliest = earliestCheckIn(visit);
  const limits = { hours: MAX_VISIT_HOURS, days: MAX_BACKDATE_DAYS, time: earliest ? format.dateTime(earliest.toISOString()) : "" };
  const change = (patch: Partial<CorrectionDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setErrors({});
    action.reset();
  };
  const errorOf = (field: keyof CorrectionErrors) => (errors[field] ? t(`visits.error.${errors[field]}`, limits) : null);
  const submit = async () => {
    if (action.isPending) return;
    const found = checkCorrection(visit, draft, timeZone, new Date());
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstError();
      return;
    }
    const patch = correctionPatch(visit, draft, timeZone);
    const refusal: { errors: CorrectionErrors | null } = { errors: null };
    const result = await action.run(async () => {
      const answer = await correctVisit(visit.id, patch, draft.reason.trim());
      if (answer.ok || answer.error.code !== "INVALID_INPUT") return answer;
      const current = await fetchVisit(orgId, visit.id);
      refusal.errors = refusedTimes(current.ok ? current.data : visit, patch, new Date());
      return answer;
    }, [keys.allVisits(orgId)]);
    if (refusal.errors) {
      action.reset();
      setErrors(refusal.errors);
      focusFirstError();
      return;
    }
    if (!result.ok) return;
    showFlash(t("visits.saved"));
    onClose();
  };
  const reasonError = errorOf("reason");
  return (
    <Dialog title={t("visits.correctTitle")} onClose={onClose} isLocked={action.isPending}>
      <form
        className="pc-form"
        noValidate
        ref={formRef}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <dl className="pc-facts pc-sunk pc-num">
          <div><dt>{t("visits.col.patient")}</dt><dd>{visit.patientName ?? t("schedule.unknownPatient")}</dd></div>
          <div><dt>{t("visits.col.carer")}</dt><dd>{visit.caregiverName}</dd></div>
          <div><dt>{t("visits.oldIn")}</dt><dd>{format.dateTime(visit.checkInAt)}</dd></div>
          <div><dt>{t("visits.oldOut")}</dt><dd>{visit.checkOutAt ? format.dateTime(visit.checkOutAt) : t("visits.missing")}</dd></div>
        </dl>
        <TextField id="fix-in" type="datetime-local" label={t("visits.newIn")} value={draft.checkIn} min={earliest ? toLocalInput(earliest.toISOString(), timeZone) : undefined} max={latest} hint={earliest && !errors.checkIn ? t("visits.inHint", limits) : undefined} error={errorOf("checkIn")} onChange={(event) => change({ checkIn: event.target.value })} />
        <TextField id="fix-out" type="datetime-local" label={t("visits.newOut")} value={draft.checkOut} max={latest} hint={errors.checkOut ? undefined : t("visits.outHint", limits)} error={errorOf("checkOut")} onChange={(event) => change({ checkOut: event.target.value })} />
        <div className="pc-check">
          <input id="fix-void" type="checkbox" checked={draft.isVoided} onChange={(event) => change({ isVoided: event.target.checked })} />
          <label htmlFor="fix-void">{t("visits.void")}</label>
        </div>
        <div className={reasonError ? "pc-field pc-field--error" : "pc-field"}>
          <label className="pc-field__label" htmlFor="fix-reason">{t("visits.reason")}</label>
          <textarea id="fix-reason" className="pc-textarea" rows={3} maxLength={REASON_MAX} required value={draft.reason} aria-invalid={reasonError ? true : undefined} aria-describedby={reasonError ? "fix-reason-hint fix-reason-error" : "fix-reason-hint"} onChange={(event) => change({ reason: event.target.value })} />
          <p className="pc-field__hint pc-num" id="fix-reason-hint">{t("visits.reasonCount", { used: draft.reason.trim().length, max: REASON_MAX })}</p>
          {reasonError ? <p className="pc-field__error" id="fix-reason-error"><CircleAlert size={16} aria-hidden="true" /><span>{reasonError}</span></p> : null}
        </div>
        <p className="pc-caption">{t("visits.trail")}</p>
        {errors.form ? <Notice tone="error">{t("visits.error.unchanged")}</Notice> : null}
        {action.error ? <OrgErrorNotice error={action.error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={action.isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={action.isPending}>{t("visits.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
