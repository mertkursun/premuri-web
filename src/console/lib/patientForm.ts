import type { NewPatient } from "../services/patients";
import type { ConsentSubject, OrgPatient } from "../types/org";

/** Limits of `org_create_patient_group` and `org_attest_consent`; the server checks them again. */
export const PATIENT_LIMITS = { name: 80, ref: 40, address: 200, document: 60 } as const;

export interface PatientDraft { displayName: string; externalRef: string; addressLine: string; lat: string; lng: string }
export const EMPTY_PATIENT: PatientDraft = { displayName: "", externalRef: "", addressLine: "", lat: "", lng: "" };
/** Values are keys under `console:patientForm.errors`. */
export type FieldErrors<T> = Partial<Record<keyof T, string>>;

const clean = (text: string): string => text.trim().replace(/\s+/g, " ");
const coordinate = (raw: string, limit: number): number | null => {
  const text = raw.trim().replace(",", ".");
  const value = Number(text);
  return /^-?\d{1,3}(\.\d+)?$/.test(text) && Math.abs(value) <= limit ? value : null;
};

export function validatePatient(draft: PatientDraft): { errors: FieldErrors<PatientDraft>; value: NewPatient | null } {
  const name = clean(draft.displayName);
  const ref = clean(draft.externalRef);
  const address = clean(draft.addressLine);
  const hasGeo = draft.lat.trim() !== "" || draft.lng.trim() !== "";
  const lat = coordinate(draft.lat, 90);
  const lng = coordinate(draft.lng, 180);
  const errors: FieldErrors<PatientDraft> = {
    ...(name === "" ? { displayName: "nameRequired" } : name.length > PATIENT_LIMITS.name ? { displayName: "nameLong" } : {}),
    ...(ref.length > PATIENT_LIMITS.ref ? { externalRef: "refLong" } : {}),
    ...(address.length > PATIENT_LIMITS.address ? { addressLine: "addressLong" } : {}),
    ...(hasGeo && lat === null ? { lat: "lat" } : {}),
    ...(hasGeo && lng === null ? { lng: "lng" } : {}),
  };
  if (Object.keys(errors).length > 0) return { errors, value: null };
  return { errors, value: { displayName: name, externalRef: ref || null, addressLine: address || null, geo: lat !== null && lng !== null ? { lat, lng } : null } };
}

/** The edit form starts from the record; the coordinates are never readable, so their fields start empty. */
export const toPatientDraft = (patient: OrgPatient): PatientDraft => ({ displayName: patient.displayName, externalRef: patient.externalRef ?? "", addressLine: patient.addressLine ?? "", lat: "", lng: "" });

/** Columns of `org_patients` a console role may write (grants of 20270110000003). */
export interface PatientPatch { display_name?: string; external_ref?: string | null; address_line?: string | null; geo_lat?: number | null; geo_lng?: number | null }

/** Only what changed. Empty location fields leave the stored location alone unless it is to be removed. */
export function patientPatch(before: OrgPatient, value: NewPatient, shouldRemoveGeo: boolean): PatientPatch {
  return {
    ...(value.displayName === before.displayName ? {} : { display_name: value.displayName }),
    ...(value.externalRef === before.externalRef ? {} : { external_ref: value.externalRef }),
    ...(value.addressLine === before.addressLine ? {} : { address_line: value.addressLine }),
    ...(value.geo ? { geo_lat: value.geo.lat, geo_lng: value.geo.lng } : shouldRemoveGeo && before.hasGeo ? { geo_lat: null, geo_lng: null } : {}),
  };
}

export interface AttestDraft { documentRef: string; signedOn: string }
export interface AttestValue extends AttestDraft { subject: ConsentSubject }
export const EMPTY_ATTEST: AttestValue = { documentRef: "", signedOn: "", subject: "patient" };

/** `today` is the organization's local day: a signature date in the future is refused. */
export function validateAttestation(draft: AttestDraft, today: string): FieldErrors<AttestDraft> {
  const ref = clean(draft.documentRef);
  return {
    ...(ref === "" ? { documentRef: "documentRequired" } : ref.length > PATIENT_LIMITS.document ? { documentRef: "documentLong" } : {}),
    ...(!/^\d{4}-\d{2}-\d{2}$/.test(draft.signedOn) ? { signedOn: "dateRequired" } : draft.signedOn > today ? { signedOn: "dateFuture" } : {}),
  };
}

const CODE_HALF = 3;
/** "K7Q4MZ" → "K7Q 4MZ". */
export const splitCode = (code: string): string => `${code.slice(0, CODE_HALF)} ${code.slice(CODE_HALF)}`.trim();
