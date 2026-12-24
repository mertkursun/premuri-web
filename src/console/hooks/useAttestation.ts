import { useState } from "react";
import { localDay } from "../lib/format";
import { EMPTY_ATTEST, validateAttestation, type AttestDraft, type AttestValue, type FieldErrors } from "../lib/patientForm";
import { attestConsent } from "../services/patients";
import { keys } from "./queryKeys";
import { useFocusFirstError } from "./useFocusFirstError";
import { useNow } from "./useNow";
import { useOrgAction } from "./useOrgAction";
import { useOrgScope } from "./useOrgScope";

/** The written consent statement, shared by the consent panel and the new patient wizard. */
export function useAttestation(groupId: string, onDone: () => void) {
  const { orgId, timeZone } = useOrgScope();
  const [value, setValue] = useState<AttestValue>(EMPTY_ATTEST);
  const [errors, setErrors] = useState<FieldErrors<AttestDraft>>({});
  const { run, isPending, error } = useOrgAction();
  const { formRef, focusFirstError } = useFocusFirstError();
  const today = localDay(useNow(), timeZone);
  const submit = async () => {
    if (isPending) return;
    const found = validateAttestation(value, today);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstError();
      return;
    }
    const result = await run(() => attestConsent(groupId, { ...value, documentRef: value.documentRef.trim() }), [keys.consents(orgId), keys.patients(orgId), keys.overview(orgId)]);
    if (result.ok) onDone();
  };
  return { value, setValue, errors, today, submit, isPending, error, formRef };
}
