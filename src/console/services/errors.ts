/**
 * Server error codes of the enterprise layer (ENTERPRISE-PRD §2–§8, ENTERPRISE-PLAN E01–E21).
 * SQL raises them as `raise exception using errcode = 'P0001', message = '<CODE>'`; the shift overlap arrives as the
 * exclusion-constraint code 23P01. Each code has a message under `console:errors.org.<CODE>`.
 */
export const ORG_ERROR_CODES = [
  "CODE_GENERATION_FAILED",
  "EMAIL_NOT_CONFIGURED",
  "EMAIL_SEND_FAILED",
  "EXPORT_LOG_FAILED",
  "INVALID_INPUT",
  "INVALID_REASON",
  "INVALID_ROLE",
  "MFA_REQUIRED",
  "NOT_ALLOWED",
  "NOT_AUTHENTICATED",
  "NOT_FOUND",
  "ORG_AI_DISABLED",
  "ORG_ALREADY_MEMBER",
  "ORG_AUDIT_FAILED",
  "ORG_CONSENT_EXISTS",
  "ORG_CONSENT_REQUIRED",
  "ORG_CONSENT_SUBJECT_INVALID",
  "ORG_CONTRACT_INACTIVE",
  "ORG_CORRECTION_IMMUTABLE",
  "ORG_DPA_REQUIRED",
  "ORG_DPA_VERSION_INVALID",
  /* Also in the facility list (`services/facility/call.ts`): since 20270201000016 the home-care shift write raises it too. */
  "ORG_FACILITY_UNIT_MANAGED",
  "ORG_GROUP_ADMIN_STAFF_ONLY",
  "ORG_GROUP_MANAGED",
  "ORG_ID_IMMUTABLE",
  "ORG_HAS_OWNER",
  "ORG_INVITE_CONFLICT",
  "ORG_INVITE_DAILY_LIMIT",
  "ORG_INVITE_EMAIL_MISMATCH",
  "ORG_INVITE_EXPIRED",
  "ORG_INVITE_NOT_PENDING",
  "ORG_INVITE_RATE_LIMITED",
  "ORG_INVITE_USED",
  "ORG_LAST_OWNER",
  "ORG_MEMBER_INACTIVE",
  "ORG_MEMBER_IN_GROUP",
  "ORG_MEMBER_NOT_FOUND",
  "ORG_NAME_INVALID",
  "ORG_BUSY",
  "ORG_PERSON_PROTECTED",
  "ORG_SEAT_CONSENT_SUBJECT",
  "ORG_SEAT_LIMIT",
  "ORG_SHIFT_CANCELLED",
  "ORG_SHIFT_CANCEL_ONLY",
  "ORG_SHIFT_CAREGIVER_NOT_ASSIGNED",
  "ORG_SHIFT_OUT_OF_RANGE",
  "ORG_SHIFT_OVERLAP",
  "ORG_STAFF_CONSENT_SUBJECT",
  "ORG_STAFF_MANAGED",
  "ORG_STEP_HOLD_OPEN",
  "ORG_STEP_NOT_ENROLLED",
  "ORG_STEP_NOT_PENDING",
  "ORG_STEP_RESET_BLOCKED",
  "ORG_STEP_RESET_INCOMPLETE",
  "ORG_STEP_RESET_LIMIT",
  "ORG_STEP_RESET_RECENT",
  "ORG_STEP_SELF_CONFIRM",
  "ORG_TEAM_ARCHIVED",
  "ORG_TEAM_LIMIT",
  "ORG_TEAM_NAME_TAKEN",
  "ORG_TIMEZONE_INVALID",
  "PATIENT_EXISTS",
  "TEAM_TOO_LARGE",
  "BULK_TOO_MANY_PAIRS",
  "AREA_TOO_LONG",
  "INVALID_PHONE",
  "ORG_LINE_LIMIT",
  "ORG_LINE_SCOPE_FIXED",
  "ORG_LINE_SCOPE_TAKEN",
  "ABSENCE_OVERLAP",
  "STEP_ORDER",
  "TARGET_NOT_AVAILABLE",
  "CHANNEL_NOT_AVAILABLE",
  "KIND_LOCKED",
  "INVALID_CODE",
  "EXPIRED",
  "USED",
  "ORG_DEMO_READ_ONLY",
  "ORG_LOGO_NOT_FOUND",
  "ORG_LOGO_PATH_INVALID",
  /* List import and the relatives an organisation writes down (CONSOLE-IMPORT-PLAN §7). */
  "IMPORT_DISABLED",
  "IMPORT_TOO_MANY_ROWS",
  "IMPORT_DAILY_LIMIT",
  "IMPORT_CLOSED",
  "IMPORT_UNDO_EXPIRED",
  "CONTACT_USE_RESIDENT",
  "CONTACT_NAME_REQUIRED",
  "PHONE_INVALID",
  "NAME_TOO_LONG",
  "NATIONAL_ID_FOUND",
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
/** org_require_role() raises its two messages with 42501 (20270110000010); nothing else is read from that class. */
const INSUFFICIENT_PRIVILEGE = "42501";
const PRIVILEGE_CODES: readonly KnownOrgErrorCode[] = ["NOT_ALLOWED", "NOT_AUTHENTICATED"];

const isKnown = (value: string): value is KnownOrgErrorCode => (ORG_ERROR_CODES as readonly string[]).includes(value);

function readField(error: unknown, field: "code" | "message"): string | null {
  if (typeof error !== "object" || error === null) return null;
  const value = (error as Record<string, unknown>)[field];
  return typeof value === "string" ? value : null;
}

/** An error this client raises itself, in the same shape as a mapped server error. */
export const orgError = (code: KnownOrgErrorCode): OrgError => ({ code, messageKey: `errors.org.${code}`, dbCode: null });

/** A demo organization refuses every write: trying again cannot help, so a screen with its own "try again" text shows the message of this error instead. */
export const isDemoRefusal = (error: OrgError | null | undefined): error is OrgError => error?.code === "ORG_DEMO_READ_ONLY";

/** Maps a PostgREST / RPC error (or anything thrown) to a known enterprise code. Never throws. */
export function toOrgError(error: unknown): OrgError {
  const dbCode = readField(error, "code");
  const message = readField(error, "message")?.trim() ?? "";
  let code: OrgErrorCode = "UNKNOWN";
  if (dbCode === EXCLUSION_VIOLATION) code = "ORG_SHIFT_OVERLAP";
  else if (dbCode === RAISE_EXCEPTION && isKnown(message)) code = message;
  else if (dbCode === INSUFFICIENT_PRIVILEGE) code = PRIVILEGE_CODES.find((known) => known === message) ?? "UNKNOWN";
  return { code, messageKey: code === "UNKNOWN" ? "errors.generic" : `errors.org.${code}`, dbCode };
}
