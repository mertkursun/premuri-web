import { useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { keys } from "../../hooks/queryKeys";
import { useFocusFirstError } from "../../hooks/useFocusFirstError";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import type { ScheduleData } from "../../hooks/useSchedule";
import type { ShiftText } from "../../hooks/useShiftText";
import { addDays } from "../../lib/format";
import { checkDraft, draftSpan, toInput, type DraftErrors, type DraftField, type ShiftDraft } from "../../lib/schedule/draft";
import { MAX_AHEAD_DAYS, NOTE_MAX } from "../../lib/schedule/week";
import { offsetMinutes } from "../../lib/schedule/zoned";
import { cancelShift, createShift, updateShift } from "../../services/shifts";
import type { LiveShift } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { SelectField } from "../ui/SelectField";
import { TextField } from "../ui/TextField";
import { TranslateNote } from "../ai/TranslateNote";

interface ShiftDialogProps {
  data: ScheduleData;
  text: ShiftText;
  today: string;
  initial: ShiftDraft;
  /** The shift being edited; null for a new one. */
  original: LiveShift | null;
  onSaved: (day: string) => void;
  onClose: () => void;
}

/** Add, edit or cancel one shift (DESIGN-CONSOLE §8.11). Also the single-pointer way to move one (WCAG 2.5.7). */
export function ShiftDialog({ data, text, today, initial, original, onSaved, onClose }: ShiftDialogProps) {
  const { t } = useTranslation("console");
  const { orgId, timeZone, format } = useOrgScope();
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [isCancelling, setIsCancelling] = useState(false);
  const { formRef, focusFirstError } = useFocusFirstError();
  const action = useOrgAction();
  const span = draftSpan(draft, timeZone);
  const input = toInput(draft, timeZone);
  const change = (patch: Partial<ShiftDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in patch))));
    action.reset();
  };
  const errorOf = (field: DraftField) => (errors[field] ? t(`schedule.error.${errors[field]}`) : null);

  const carers = draft.groupId ? data.assignments.usersOf(draft.groupId) : data.staff.filter((member) => member.status === "active" && member.role === "caregiver").map((member) => member.userId);
  const patients = data.patients.filter((patient) => patient.groupId && (original !== null || draft.groupId !== "" || !draft.caregiverUserId || data.assignments.has(patient.groupId, draft.caregiverUserId)));
  const pickGroup = (groupId: string) => change({ groupId, caregiverUserId: groupId && !data.assignments.has(groupId, draft.caregiverUserId) ? "" : draft.caregiverUserId });

  const submit = async () => {
    if (action.isPending) return;
    const found = checkDraft(draft, timeZone, today, original);
    setErrors(found);
    if (Object.keys(found).length > 0 || !input) {
      focusFirstError();
      return;
    }
    const result = await action.run<unknown>(() => (original ? updateShift(orgId, original.id, input) : createShift(orgId, input)), [keys.allShifts(orgId)]);
    if (!result.ok) return;
    showFlash(t(original ? "schedule.saved" : "schedule.added", { caregiver: text.caregiver(draft.caregiverUserId), day: text.labels.long(draft.day), hours: text.hours(input) }));
    onSaved(draft.day);
  };
  const removeShift = async () => {
    if (!original) return;
    const result = await action.run(() => cancelShift(orgId, original.id), [keys.allShifts(orgId)]);
    if (!result.ok) return;
    showFlash(t("schedule.cancelled", { caregiver: text.caregiverOf(original), day: text.labels.long(text.dayOf(original)), hours: text.hours(original) }));
    onClose();
  };
  const failure = action.error ? <Notice tone="error">{input && !isCancelling ? text.failure(action.error, input, original?.id ?? null) : t(action.error.messageKey)}{action.error.code === "ORG_SHIFT_OVERLAP" ? ` ${t("schedule.overlapHint")}` : null}</Notice> : null;

  if (original && isCancelling) {
    return (
      <Dialog title={t("schedule.cancelTitle")} onClose={onClose} isLocked={action.isPending}>
        <p>{t("schedule.cancelBody", { caregiver: text.caregiverOf(original), patient: text.patientOf(original), day: text.labels.long(text.dayOf(original)), hours: text.hours(original) })}</p>
        {failure}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={action.isPending} onClick={() => setIsCancelling(false)}>{t("schedule.keep")}</Button>
          <Button variant="danger" isLoading={action.isPending} onClick={() => void removeShift()}>{t("schedule.cancelShift")}</Button>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog title={t(original ? "schedule.editTitle" : "schedule.newTitle")} onClose={onClose} isLocked={action.isPending}>
      <form
        className="pc-form"
        noValidate
        ref={formRef}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <SelectField
          id="shift-patient"
          label={t("schedule.patient")}
          value={draft.groupId}
          error={errorOf("groupId")}
          options={[{ value: "", label: t("schedule.pickPatient") }, ...patients.map((patient) => ({ value: patient.groupId ?? "", label: data.openGroups.has(patient.groupId ?? "") ? patient.displayName : t("schedule.waiting", { name: patient.displayName }), isDisabled: !data.openGroups.has(patient.groupId ?? "") }))]}
          onChange={pickGroup}
        />
        <SelectField
          id="shift-carer"
          label={t("schedule.carer")}
          value={draft.caregiverUserId}
          error={errorOf("caregiverUserId")}
          hint={draft.groupId && carers.length === 0 ? t("schedule.noCarers") : t("schedule.carerHint")}
          options={[{ value: "", label: t("schedule.pickCarer") }, ...carers.map((userId) => ({ value: userId, label: text.caregiver(userId) }))]}
          onChange={(caregiverUserId) => change({ caregiverUserId })}
        />
        <TextField id="shift-day" type="date" label={t("schedule.day")} value={draft.day} min={original ? undefined : today} max={addDays(today, MAX_AHEAD_DAYS)} error={errorOf("day")} onChange={(event) => change({ day: event.target.value })} />
        <div className="pc-pair">
          <TextField id="shift-from" type="time" label={t("schedule.from")} value={draft.from} error={errorOf("from")} onChange={(event) => change({ from: event.target.value, to: draft.to })} />
          <TextField id="shift-to" type="time" label={t("schedule.to")} value={draft.to} error={errorOf("to")} onChange={(event) => change({ to: event.target.value })} />
        </div>
        {span ? (
          <p className="pc-caption pc-num" role="status">
            {[
              t("schedule.length", { duration: format.duration(span.endsAt.getTime() - span.startsAt.getTime()) }),
              span.isOvernight ? t("schedule.overnight") : null,
              offsetMinutes(span.startsAt, timeZone) === offsetMinutes(span.endsAt, timeZone) ? null : t("schedule.clockChange"),
            ].filter(Boolean).join(" · ")}
          </p>
        ) : null}
        <TextField id="shift-note" label={t("schedule.note")} value={draft.note} maxLength={NOTE_MAX} autoComplete="off" hint={t("schedule.noteHint")} error={errorOf("note")} onChange={(event) => change({ note: event.target.value })} />
        {original ? <TranslateNote source="shift" id={original.id} text={original.note} /> : null}
        {failure}
        <div className="pc-dialog__actions">
          {original ? <Button className="pc-push" variant="danger-outline" disabled={action.isPending} onClick={() => setIsCancelling(true)}>{t("schedule.cancelShift")}</Button> : null}
          <Button variant="ghost" disabled={action.isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={action.isPending}>{t("schedule.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
