/**
 * Server error codes of the enterprise layer (ENTERPRISE-PRD §2–§8, ENTERPRISE-PLAN E01–E21).
 * SQL raises them as `raise exception using errcode = 'P0001', message = '<CODE>'`; the shift overlap arrives as the
 * exclusion-constraint code 23P01. Each code has a message under `console:errors.org.<CODE>`.
 */
export const ORG_ERROR_CODES = [
  "ORG_AI_DISABLED",
  "ORG_CONSENT_REQUIRED",
  "ORG_DPA_REQUIRED",
  "ORG_GROUP_ADMIN_STAFF_ONLY",
  "ORG_GROUP_MANAGED",
  "ORG_ID_IMMUTABLE",
  "ORG_INVITE_EMAIL_MISMATCH",
  "ORG_LAST_OWNER",
  "ORG_SEAT_LIMIT",
  "ORG_SHIFT_CAREGIVER_NOT_ASSIGNED",
  "ORG_SHIFT_OUT_OF_RANGE",
  "ORG_SHIFT_OVERLAP",
  "ORG_STAFF_MANAGED",
  "INVALID_CODE",
  "EXPIRED",
  "USED",
] as const;

export type KnownOrgErrorCode = (typeof ORG_ERROR_CODES)[number];
/** `UNKNOWN` = any failure without a known code; the UI shows the generic message. */
export type OrgErrorCode = KnownOrgErrorCode | "UNKNOWN";

export interface OrgError {
  code: OrgErrorCode;
  /** Message key in the `console` namespace. */
  messageKey: string;
  /** The raw database code (P0001, 23P01, …) for the small support line; never shown as the message. */
  dbCode: string | null;
}

const EXCLUSION_VIOLATION = "23P01";
const RAISE_EXCEPTION = "P0001";

const isKnown = (value: string): value is KnownOrgErrorCode => (ORG_ERROR_CODES as readonly string[]).includes(value);

function readField(error: unknown, field: "code" | "message"): string | null {
  if (typeof error !== "object" || error === null) return null;
  const value = (error as Record<string, unknown>)[field];
  return typeof value === "string" ? value : null;
}

/** Maps a PostgREST / RPC error (or anything thrown) to a known enterprise code. Never throws. */
export function toOrgError(error: unknown): OrgError {
  const dbCode = readField(error, "code");
  const message = readField(error, "message")?.trim() ?? "";
  let code: OrgErrorCode = "UNKNOWN";
  if (dbCode === EXCLUSION_VIOLATION) code = "ORG_SHIFT_OVERLAP";
  else if (dbCode === RAISE_EXCEPTION && isKnown(message)) code = message;
  return { code, messageKey: code === "UNKNOWN" ? "errors.generic" : `errors.org.${code}`, dbCode };
}
