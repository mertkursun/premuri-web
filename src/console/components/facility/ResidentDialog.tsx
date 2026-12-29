import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FamilyDraftButton } from "../ai/family/FamilyDraftButton";
import { FamilyDraftDialog } from "../ai/family/FamilyDraftDialog";
import { facilityKeys } from "../../hooks/facility/keys";
import { useNow } from "../../hooks/useNow";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { LIMITS, birthYearError } from "../../lib/facility/forms";
import { isClinicalOpen, nextStatuses } from "../../lib/facility/residents";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import { isAway, updateResident, type ResidentPatch } from "../../services/facility/residents";
import { GENDERS, type Gender, type Resident } from "../../types/facility";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { SelectField } from "../ui/SelectField";
import { OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";
import { DoorPlate } from "./DoorPlate";
import { ResidentCareSection } from "./ResidentCareSection";
import { ResidentContacts } from "./ResidentContacts";
import { ResidentAssessmentList } from "./assessments/ResidentAssessmentList";
import { FamilySummarySwitch } from "./residents/FamilySummarySwitch";
import { IncidentFamilySwitch } from "./residents/IncidentFamilySwitch";
import { ReturnDateDialog } from "./residents/ReturnDateDialog";
import { ResidentStatusDialog } from "./ResidentStatusDialog";

/**
 * A resident's card in the list (CH26): door plate, what can be corrected (birth year, gender; the care level once
 * there is consent), the care profile with its two switches, and the relatives. Without a live consent the clinical
 * records stay locked.
 */
interface ResidentDialogProps {
  facilityId: string;
  resident: Resident;
  /** The expected return of a resident who is away, when one is set: the date dialog opens with it. */
  expectedReturnAt?: string | null;
  onClose: () => void;
}

export function ResidentDialog({ facilityId, resident, expectedReturnAt = null, onClose }: ResidentDialogProps) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const [isChangingStatus, setIsChangingStatus] = useState(false);
  const [isChangingReturn, setIsChangingReturn] = useState(false);
  /* Offered only when this role has somewhere to move the resident to; the server has the last word. */
  const canChangeStatus = nextStatuses(resident.status, role).length > 0;
  const thisYear = useNow().getFullYear();
  const [birthYear, setBirthYear] = useState(resident.birthYear ? String(resident.birthYear) : "");
  const [gender, setGender] = useState<Gender | "">(resident.gender ?? "");
  const [careLevel, setCareLevel] = useState(resident.careLevel ?? "");
  const [yearError, setYearError] = useState<string | null>(null);
  const { run, isPending, error, reset } = useOrgAction();
  const hasConsent = resident.consent === "granted";
  const [family, setFamily] = useState<"closed" | "open" | "returned">("closed");
  const save = async () => {
    if (isPending) return;
    const invalid = birthYearError(birthYear, thisYear);
    setYearError(invalid);
    if (invalid) return;
    const patch: ResidentPatch = {
      birth_year: birthYear.trim() === "" ? null : Number(birthYear.trim()),
      gender: gender || null,
      /* Sent only with a consent: without one the server refuses the whole patch. */
      ...(hasConsent ? { care_level: careLevel.trim() || null } : {}),
    };
    const result = await run(() => updateResident(resident.orgPatientId, patch), [facilityKeys.residents(orgId, facilityId)]);
    if (result.ok) onClose();
  };
  if (family === "open") {
    return <FamilyDraftDialog patientId={resident.orgPatientId} kind="day" isResident isNested onClose={() => setFamily("returned")} onAddContact={() => setFamily("returned")} />;
  }
  return (
    <Dialog title={resident.displayName} onClose={onClose} isLocked={isPending} isWide>
      <div className="pc-stack">
        <div className="pc-actions">
          <p className="pc-caption">
            <DoorPlate room={resident.roomName} bed={resident.bedLabel} /> {resident.unitName} · {t(`facility.status.${resident.status}`)}
          </p>
          {canChangeStatus ? <Button variant="outline" size="sm" disabled={isPending} onClick={() => setIsChangingStatus(true)}>{t("facility.statusChange.open")}</Button> : null}
          {isAway(resident.status) ? <Button variant="outline" size="sm" disabled={isPending} onClick={() => setIsChangingReturn(true)}>{t("facility.g2b.returnDate.open")}</Button> : null}
        </div>
        {isClinicalOpen(resident) && resident.groupId ? (
          <ConsoleLink className="pc-link" to={`${PATHS.patients}/${resident.groupId}`}>{t("facility.residents.openRecords")}</ConsoleLink>
        ) : (
          <Notice tone="lock">
            {t(`facility.residents.locked.${resident.consent}`)}
            {resident.groupId ? <> <ConsoleLink className="pc-link" to={`${PATHS.patients}/${resident.groupId}`}>{t("facility.residents.toConsent")}</ConsoleLink></> : null}
          </Notice>
        )}
        <form
          className="pc-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <TextField
            id="resident-birth-year"
            label={t("facility.fields.birthYear")}
            value={birthYear}
            inputMode="numeric"
            maxLength={4}
            autoComplete="off"
            placeholder="1944"
            hint={t("facility.fields.birthYearHint")}
            error={yearError ? t("facility.validation.birthYear", { min: LIMITS.birthYearMin, max: thisYear }) : null}
            onChange={(event) => {
              setBirthYear(event.target.value);
              setYearError(null);
              reset();
            }}
          />
          <SelectField id="resident-gender" label={t("facility.fields.gender")} value={gender} options={[{ value: "", label: t("facility.gender.unset") }, ...GENDERS.map((value) => ({ value, label: t(`facility.gender.${value}`) }))]} onChange={(value) => setGender(value)} />
          <TextField id="resident-care-level" label={t("facility.fields.careLevel")} value={careLevel} maxLength={LIMITS.careLevel} autoComplete="off" disabled={!hasConsent} hint={t(hasConsent ? "facility.fields.optional" : "facility.fields.careLevelLocked")} onChange={(event) => setCareLevel(event.target.value)} />
          {error ? <OrgErrorNotice error={error} /> : null}
          <div className="pc-form__actions">
            <Button type="submit" isLoading={isPending}>{t("facility.common.save")}</Button>
          </div>
        </form>
        <ResidentCareSection resident={resident} />
        <FamilySummarySwitch facilityId={facilityId} resident={resident} />
        <IncidentFamilySwitch orgPatientId={resident.orgPatientId} />
        <ResidentAssessmentList orgPatientId={resident.orgPatientId} residentName={resident.displayName} />
        <ResidentContacts resident={resident} />
        {hasConsent ? <FamilyDraftButton autoFocus={family === "returned"} onPress={() => setFamily("open")} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.close")}</Button>
        </div>
      </div>
      {isChangingReturn ? <ReturnDateDialog resident={resident} current={expectedReturnAt} onClose={() => setIsChangingReturn(false)} /> : null}
      {isChangingStatus ? <ResidentStatusDialog facilityId={facilityId} resident={resident} onClose={() => setIsChangingStatus(false)} onDone={onClose} /> : null}
    </Dialog>
  );
}
