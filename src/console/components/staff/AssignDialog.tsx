import { useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { useConsents, usePatients } from "../../hooks/orgQueries";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { matches } from "../../lib/format";
import { currentConsent } from "../../services/patients";
import { assignStaff } from "../../services/staff";
import { STAFF_GROUP_ROLES, type StaffGroupRole } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { SearchField } from "../ui/SearchField";
import { SelectField } from "../ui/SelectField";
import { LoadError, OrgErrorNotice, SkeletonRows } from "../ui/states";

interface AssignDialogProps { memberId: string; name: string; assigned: ReadonlySet<string>; onClose: () => void }

/** Pick a patient group and a group role. Groups without consent are listed but closed, with the reason. */
export function AssignDialog({ memberId, name, assigned, onClose }: AssignDialogProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const patients = usePatients(orgId);
  const consents = useConsents(orgId);
  const [query, setQuery] = useState("");
  const [groupId, setGroupId] = useState<string | null>(null);
  const [role, setRole] = useState<StaffGroupRole>("caregiver");
  const [isMissing, setIsMissing] = useState(false);
  const { run, isPending, error } = useOrgAction();
  const readError = patients.error ?? consents.error;
  const consentData = consents.data;
  const options =
    patients.data && consentData
      ? patients.data.flatMap((patient) => {
          const id = patient.groupId;
          const isOpen = patient.status === "active" || patient.status === "pending_consent";
          if (!id || !isOpen || assigned.has(id)) return [];
          return [{ id, patient, hasConsent: currentConsent(consentData.filter((consent) => consent.groupId === id))?.status === "granted" }];
        })
      : null;
  const shown = options?.filter(({ patient }) => matches(query, patient.displayName, patient.externalRef));
  const submit = async () => {
    if (isPending) return;
    const target = options?.find((option) => option.id === groupId);
    setIsMissing(!target);
    if (!target) return;
    const result = await run(() => assignStaff(target.id, memberId, role), [keys.staffLinks(orgId), keys.groupDetail(orgId, target.id)]);
    if (!result.ok) return;
    showFlash(t("assign.done", { name, patient: target.patient.displayName }));
    onClose();
  };
  return (
    <Dialog title={t("assign.title", { name })} onClose={onClose} isLocked={isPending} isWide>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <SearchField id="assign-search" label={t("assign.search")} value={query} onChange={setQuery} />
        {readError && !options ? <LoadError error={readError} onRetry={() => [patients, consents].forEach((read) => void read.refetch())} /> : null}
        {!options && !readError ? <SkeletonRows rows={4} /> : null}
        {shown ? (
          <fieldset className="pc-fieldset pc-picklist" aria-describedby="assign-problem">
            <legend>{t("assign.group")}</legend>
            {shown.length === 0 ? <p className="pc-caption">{t(query.trim() ? "assign.noMatch" : "assign.none")}</p> : null}
            {shown.map(({ id, patient, hasConsent }) => (
              <label key={id} className="pc-option">
                <input
                  type="radio"
                  name="assign-group"
                  value={id}
                  checked={groupId === id}
                  disabled={!hasConsent}
                  onChange={() => {
                    setGroupId(id);
                    setIsMissing(false);
                  }}
                />
                <span>
                  <strong>{patient.displayName}</strong>
                  <span className="pc-cell-sub">{[patient.externalRef, hasConsent ? null : t("assign.noConsent")].filter(Boolean).join(" · ")}</span>
                </span>
              </label>
            ))}
          </fieldset>
        ) : null}
        <p id="assign-problem" className="pc-field__error" role="alert">{isMissing ? t("assign.pick") : null}</p>
        <SelectField id="assign-role" label={t("assign.role")} value={role} options={STAFF_GROUP_ROLES.map((value) => ({ value, label: t(`groupRole.${value}`) }))} hint={t(`assign.roleHint.${role}`)} onChange={setRole} />
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t("assign.submit")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
