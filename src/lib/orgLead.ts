/**
 * The organisation request form (Enterprise gap G40), the pure part: the same rules as the `org-lead` Edge Function
 * (apps/premuri/supabase/functions/_shared/orgLeadCore.ts), the body it accepts and the outcome of one request.
 * The server decides; this only saves a round trip and names the field that is wrong.
 */
export const ORG_TYPES = ["home_care", "care_home", "nursing_home", "other"] as const;
export const PATIENT_BANDS = ["1-20", "21-50", "51-200", "201-500", "500+"] as const;
export const STAFF_BANDS = ["1-10", "11-50", "51-200", "200+"] as const;
export const NOTE_MAX = 500;
/** The server refuses a longer hidden field; a person never fills it at all. */
export const TRAP_MAX = 200;
export const ORG_LEAD_FUNCTION = "org-lead";

export type OrgType = (typeof ORG_TYPES)[number];
export type LeadLocale = "tr" | "en";
export type LeadField = "orgName" | "contactName" | "email" | "phone" | "orgType" | "patientBand" | "staffBand" | "note";
export type LeadFieldError = "required" | "length" | "invalid";
export type LeadErrors = Partial<Record<LeadField, LeadFieldError>>;
export type LeadOutcome = "ok" | "invalid" | "limited" | "unavailable";

/** What the form holds: every field as text, the hidden one included. */
export type LeadValues = Record<LeadField | "website", string>;

export interface LeadPayload {
  orgName: string;
  contactName: string;
  email: string;
  orgType: OrgType;
  locale: LeadLocale;
  phone?: string;
  patientBand?: (typeof PATIENT_BANDS)[number];
  staffBand?: (typeof STAFF_BANDS)[number];
  note?: string;
  website: string;
}

export const EMPTY_LEAD: LeadValues = { orgName: "", contactName: "", email: "", phone: "", orgType: "", patientBand: "", staffBand: "", note: "", website: "" };
/** Order of the fields on the page: the first wrong one takes the focus. */
export const LEAD_FIELDS: readonly LeadField[] = ["orgName", "contactName", "email", "phone", "orgType", "patientBand", "staffBand", "note"];

/** Id of a field's control on the page. */
export const leadFieldId = (name: LeadField): string => `lead-${name}`;

const LIMITS = { orgName: [2, 120], contactName: [2, 80], email: [6, 254], phone: [7, 20] } as const;
const EMAIL = /^[^\s@<>"',;:\\]+@[^\s@<>"',;:\\]+\.[^\s@<>"',;:\\.]{2,}$/;
const PHONE = /^\+?[0-9][0-9 ()-]{5,18}[0-9]$/;
// oxlint-disable-next-line no-control-regex -- the server refuses these characters; the form names the field first
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/;
// oxlint-disable-next-line no-control-regex -- as above; a note may hold line breaks and tabs
const CONTROL_IN_NOTE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/;

/** One line the way the server reads it: trimmed, runs of spaces folded. */
const line = (value: string): string => value.trim().replace(/ {2,}/g, " ");
const isOneOf = <T extends string>(list: readonly T[], value: string): value is T => (list as readonly string[]).includes(value);

function checkLine(value: string, [min, max]: readonly [number, number], isRequired: boolean): LeadFieldError | undefined {
  const text = line(value);
  if (text === "") return isRequired ? "required" : undefined;
  if (CONTROL.test(value)) return "invalid";
  return text.length < min || text.length > max ? "length" : undefined;
}

function checkNote(value: string): LeadFieldError | undefined {
  const text = value.trim();
  if (text === "") return undefined;
  if (CONTROL_IN_NOTE.test(value)) return "invalid";
  return text.length > NOTE_MAX ? "length" : undefined;
}

const checkChoice = (list: readonly string[], value: string): LeadFieldError | undefined => (value === "" || isOneOf(list, value) ? undefined : "invalid");

/** The wrong fields, each with what is wrong; an empty object when the server would take the form. */
export function validateLead(values: LeadValues): LeadErrors {
  const email = line(values.email).toLowerCase();
  const phone = line(values.phone);
  const found: Record<LeadField, LeadFieldError | undefined> = {
    orgName: checkLine(values.orgName, LIMITS.orgName, true),
    contactName: checkLine(values.contactName, LIMITS.contactName, true),
    email: checkLine(values.email, LIMITS.email, true) ?? (EMAIL.test(email) ? undefined : "invalid"),
    phone: checkLine(values.phone, LIMITS.phone, false) ?? (phone === "" || PHONE.test(phone) ? undefined : "invalid"),
    orgType: values.orgType === "" ? "required" : checkChoice(ORG_TYPES, values.orgType),
    patientBand: checkChoice(PATIENT_BANDS, values.patientBand),
    staffBand: checkChoice(STAFF_BANDS, values.staffBand),
    note: checkNote(values.note),
  };
  return Object.fromEntries(Object.entries(found).filter(([, error]) => error !== undefined)) as LeadErrors;
}

/** The request body for values that passed `validateLead`: empty optional fields are left out, never sent empty. */
export function buildLeadPayload(values: LeadValues, locale: LeadLocale): LeadPayload {
  const phone = line(values.phone);
  const note = values.note.trim();
  return {
    orgName: line(values.orgName),
    contactName: line(values.contactName),
    email: line(values.email).toLowerCase(),
    orgType: isOneOf(ORG_TYPES, values.orgType) ? values.orgType : "other",
    locale,
    ...(phone ? { phone } : {}),
    ...(isOneOf(PATIENT_BANDS, values.patientBand) ? { patientBand: values.patientBand } : {}),
    ...(isOneOf(STAFF_BANDS, values.staffBand) ? { staffBand: values.staffBand } : {}),
    ...(note ? { note } : {}),
    website: values.website.slice(0, TRAP_MAX),
  };
}

/** How long one request may take; past it the form says "unavailable" and lets the visitor try again. */
export const LEAD_TIMEOUT_MS = 15000;

const OUTCOME_BY_STATUS: Readonly<Record<number, LeadOutcome>> = { 200: "ok", 400: "invalid", 429: "limited" };

/**
 * Sends one request. The content travels only in the body: nothing in the address, no cookies, no referrer.
 * Every answer the function does not define, every network failure and a request that runs past `LEAD_TIMEOUT_MS`
 * reads as "unavailable".
 */
export async function submitLead(url: string, payload: LeadPayload, send: typeof fetch = fetch): Promise<LeadOutcome> {
  try {
    const response = await send(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      signal: AbortSignal.timeout(LEAD_TIMEOUT_MS),
    });
    return OUTCOME_BY_STATUS[response.status] ?? "unavailable";
  } catch {
    return "unavailable";
  }
}
