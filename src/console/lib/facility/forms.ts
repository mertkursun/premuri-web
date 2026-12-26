import { toE164 } from "../phone";
import type { ContactInput, Gender } from "../../types/facility";
import type { AdmitInput } from "../../services/facility/residents";
import type { FacilityInput } from "../../services/facility/structure";

/** Field rules of the facility forms: the same limits as the tables, checked before anything is sent. */
export const LIMITS = { facilityName: 120, license: 80, capacityMax: 2000, unitName: 60, roomName: 40, roomCapacityMax: 8, bedLabel: 20, residentName: 80, careLevel: 20, externalRef: 40, contactName: 120, relation: 40, guardianship: 60, templateName: 40, roundTimesMax: 12, graceMin: 15, graceMax: 180, birthYearMin: 1900 } as const;

/** Keys under `console:facility.validation`. */
export type FieldErrors<T> = Partial<Record<keyof T, string>>;
const clean = (text: string): string => text.trim().replace(/\s+/g, " ");
const whole = (text: string): number | null => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : null);
export const hasErrors = (errors: object): boolean => Object.keys(errors).length > 0;

/** A name between 1 and `max` characters: "required" | "tooLong" | null. */
export function nameError(text: string, max: number): string | null {
  const value = clean(text);
  return value === "" ? "required" : value.length > max ? "tooLong" : null;
}
/** A whole number in `[min, max]`: "numberRange" | null. */
export const rangeError = (text: string, min: number, max: number): string | null => {
  const value = whole(text);
  return value === null || value < min || value > max ? "numberRange" : null;
};

export interface FacilityDraft { name: string; capacity: string; licenseRef: string }
export function validateFacility(draft: FacilityDraft): { errors: FieldErrors<FacilityDraft>; value: FacilityInput | null } {
  const name = nameError(draft.name, LIMITS.facilityName);
  const capacity = rangeError(draft.capacity, 1, LIMITS.capacityMax);
  const errors: FieldErrors<FacilityDraft> = { ...(name ? { name } : {}), ...(capacity ? { capacity } : {}), ...(clean(draft.licenseRef).length > LIMITS.license ? { licenseRef: "tooLong" } : {}) };
  return { errors, value: hasErrors(errors) ? null : { name: clean(draft.name), capacity: Number(draft.capacity.trim()), licenseRef: clean(draft.licenseRef) || null } };
}

/** "08:00, 12:00 18:00" → sorted unique `HH:MM` list, or null when a part is not a time or there are too many. */
export function parseRoundTimes(text: string): string[] | null {
  const parts = text.split(/[\s,;]+/).filter((part) => part !== "");
  if (parts.length > LIMITS.roundTimesMax || parts.some((part) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(part))) return null;
  return [...new Set(parts)].sort();
}

export interface IdentityDraft { displayName: string; birthYear: string; gender: Gender | ""; careLevel: string; externalRef: string }
export const EMPTY_IDENTITY: IdentityDraft = { displayName: "", birthYear: "", gender: "", careLevel: "", externalRef: "" };

/** Year only (no identity number, no full birth date): empty or a year between 1900 and this year. */
export function birthYearError(text: string, thisYear: number): string | null {
  if (text.trim() === "") return null;
  return rangeError(text, LIMITS.birthYearMin, thisYear) ? "birthYear" : null;
}
export function validateIdentity(draft: IdentityDraft, thisYear: number): { errors: FieldErrors<IdentityDraft>; value: Omit<AdmitInput, "bedId"> | null } {
  const name = nameError(draft.displayName, LIMITS.residentName);
  const year = birthYearError(draft.birthYear, thisYear);
  const errors: FieldErrors<IdentityDraft> = {
    ...(name ? { displayName: name } : {}),
    ...(year ? { birthYear: year } : {}),
    ...(clean(draft.careLevel).length > LIMITS.careLevel ? { careLevel: "tooLong" } : {}),
    ...(clean(draft.externalRef).length > LIMITS.externalRef ? { externalRef: "tooLong" } : {}),
  };
  if (hasErrors(errors)) return { errors, value: null };
  return { errors, value: { displayName: clean(draft.displayName), birthYear: whole(draft.birthYear), gender: draft.gender || null, careLevel: clean(draft.careLevel) || null, externalRef: clean(draft.externalRef) || null } };
}

export interface ContactDraft { fullName: string; relation: string; phone: string; isLegalRepresentative: boolean; guardianshipRef: string; guardianshipOn: string; isPrimary: boolean }
export const EMPTY_CONTACT: ContactDraft = { fullName: "", relation: "", phone: "", isLegalRepresentative: false, guardianshipRef: "", guardianshipOn: "", isPrimary: true };
export const isContactEmpty = (draft: ContactDraft): boolean => clean(draft.fullName) === "" && clean(draft.relation) === "" && draft.phone.trim() === "" && !draft.isLegalRepresentative;

/** A legal representative is recorded with the guardianship document and its date (the server refuses otherwise). */
export function validateContact(draft: ContactDraft, id: string | null, today: string): { errors: FieldErrors<ContactDraft>; value: ContactInput | null } {
  const name = nameError(draft.fullName, LIMITS.contactName);
  const phone = draft.phone.trim() === "" ? null : toE164(draft.phone);
  const isDate = /^\d{4}-\d{2}-\d{2}$/.test(draft.guardianshipOn);
  const errors: FieldErrors<ContactDraft> = {
    ...(name ? { fullName: name } : {}),
    ...(clean(draft.relation).length > LIMITS.relation ? { relation: "tooLong" } : {}),
    ...(draft.phone.trim() !== "" && phone === null ? { phone: "phone" } : {}),
    ...(draft.isLegalRepresentative && clean(draft.guardianshipRef) === "" ? { guardianshipRef: "guardianshipRef" } : clean(draft.guardianshipRef).length > LIMITS.guardianship ? { guardianshipRef: "tooLong" } : {}),
    ...(draft.isLegalRepresentative && !isDate ? { guardianshipOn: "guardianshipOn" } : isDate && draft.guardianshipOn > today ? { guardianshipOn: "dateFuture" } : {}),
  };
  if (hasErrors(errors)) return { errors, value: null };
  return {
    errors,
    value: {
      id, fullName: clean(draft.fullName), relation: clean(draft.relation) || null, phone, isLegalRepresentative: draft.isLegalRepresentative,
      guardianshipRef: draft.isLegalRepresentative ? clean(draft.guardianshipRef) : null, guardianshipOn: draft.isLegalRepresentative ? draft.guardianshipOn : null, isPrimary: draft.isPrimary,
    },
  };
}
