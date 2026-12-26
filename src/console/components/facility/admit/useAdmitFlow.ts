import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useNow } from "../../../hooks/useNow";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { EMPTY_CONTACT, EMPTY_IDENTITY, hasErrors, isContactEmpty, validateContact, validateIdentity, type ContactDraft, type FieldErrors, type IdentityDraft } from "../../../lib/facility/forms";
import { localDay } from "../../../lib/format";
import { validateAttestation, type AttestDraft } from "../../../lib/patientForm";
import type { OrgError } from "../../../services/errors";
import { admitResident, saveContact, type Admitted } from "../../../services/facility/residents";
import { attestConsent, createFamilyInvite } from "../../../services/patients";
import type { ConsentSubject } from "../../../types/org";

export const ADMIT_STEPS = ["identity", "contact", "consent", "bed"] as const;
export type AdmitStep = (typeof ADMIT_STEPS)[number];
export type ConsentMethod = "written" | "in_app";
export interface ConsentDraft extends AttestDraft { method: ConsentMethod; subject: ConsentSubject }

export interface AdmitDraft { identity: IdentityDraft; contact: ContactDraft; consent: ConsentDraft; bedId: string }
export interface AdmitErrors { identity: FieldErrors<IdentityDraft>; contact: FieldErrors<ContactDraft>; consent: FieldErrors<AttestDraft> }
/** What happened after the resident was created; a follow-up that failed is named, the resident stays. */
export interface AdmitOutcome { admitted: Admitted; name: string; contactError: OrgError | null; consentError: OrgError | null; isAttested: boolean; code: string | null }

const NO_ERRORS: AdmitErrors = { identity: {}, contact: {}, consent: {} };

/**
 * The admission flow (CH26): identity → relative / legal representative → consent → bed, written in one go at the
 * end. The resident is created first; the relative and the consent follow, and each failure is reported on its own.
 */
export function useAdmitFlow(facilityId: string, initialBedId: string) {
  const { orgId, timeZone } = useOrgScope();
  const client = useQueryClient();
  const now = useNow();
  const today = localDay(now, timeZone);
  const [step, setStep] = useState<AdmitStep>("identity");
  const [draft, setDraft] = useState<AdmitDraft>({ identity: EMPTY_IDENTITY, contact: EMPTY_CONTACT, consent: { method: "written", subject: "patient", documentRef: "", signedOn: "" }, bedId: initialBedId });
  const [errors, setErrors] = useState<AdmitErrors>(NO_ERRORS);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<OrgError | null>(null);
  const [outcome, setOutcome] = useState<AdmitOutcome | null>(null);

  const change = (patch: Partial<AdmitDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setErrors(NO_ERRORS);
    setError(null);
  };
  const check = (at: AdmitStep): boolean => {
    const next: AdmitErrors = {
      identity: at === "identity" ? validateIdentity(draft.identity, now.getFullYear()).errors : {},
      contact: at === "contact" && !isContactEmpty(draft.contact) ? validateContact(draft.contact, null, today).errors : {},
      consent: at === "consent" && draft.consent.method === "written" ? validateAttestation(draft.consent, today) : {},
    };
    setErrors(next);
    return !hasErrors(next.identity) && !hasErrors(next.contact) && !hasErrors(next.consent);
  };
  const index = ADMIT_STEPS.indexOf(step);
  const forward = () => {
    const next = ADMIT_STEPS[index + 1];
    if (next && check(step)) setStep(next);
  };
  const back = () => {
    const previous = ADMIT_STEPS[index - 1];
    if (previous) setStep(previous);
  };

  const submit = async () => {
    const identity = validateIdentity(draft.identity, now.getFullYear()).value;
    if (isPending || !identity) return;
    setIsPending(true);
    setError(null);
    const created = await admitResident(facilityId, { ...identity, bedId: draft.bedId || null });
    if (!created.ok) {
      setIsPending(false);
      setError(created.error);
      return;
    }
    const { orgPatientId, groupId } = created.data;
    const contact = isContactEmpty(draft.contact) ? null : validateContact(draft.contact, null, today).value;
    const savedContact = contact ? await saveContact(orgPatientId, contact) : null;
    const isWritten = draft.consent.method === "written";
    const consent = isWritten
      ? await attestConsent(groupId, { documentRef: draft.consent.documentRef.trim(), signedOn: draft.consent.signedOn, subject: draft.consent.subject })
      : await createFamilyInvite(groupId, draft.consent.subject === "patient" ? "patient" : "viewer");
    [facilityKeys.residents(orgId, facilityId), facilityKeys.overview(orgId, facilityId)].forEach((queryKey) => void client.invalidateQueries({ queryKey }));
    setIsPending(false);
    setOutcome({
      admitted: created.data,
      name: identity.displayName,
      contactError: savedContact && !savedContact.ok ? savedContact.error : null,
      consentError: consent.ok ? null : consent.error,
      isAttested: isWritten && consent.ok,
      code: !isWritten && consent.ok ? consent.data : null,
    });
  };
  return { step, index, draft, errors, isPending, error, outcome, today, change, forward, back, submit, isLast: index === ADMIT_STEPS.length - 1 };
}
export type AdmitFlow = ReturnType<typeof useAdmitFlow>;
