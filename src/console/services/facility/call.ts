import { isRow, retryBusy, str, type Row } from "../call";
import { toOrgError, type OrgError } from "../errors";
import type { OrgResult } from "../orgSession";

/**
 * Error codes of the facility migrations (`apps/premuri/docs/CARE-HOME-API.md` §8) that the shared list does not know.
 * Each has a text under `console:facility.errors.<CODE>`; codes the shared list knows keep their `errors.org` text.
 */
export const FACILITY_ERROR_CODES = [
  "ORG_FACILITY_UNIT_MANAGED",
  "INVALID_TITLE",
  "INVALID_CAPABILITIES",
  "NOTE_TOO_LONG",
  "FACILITY_DISABLED",
  "FACILITY_INVALID",
  "FACILITY_NAME_TAKEN",
  "FACILITY_IN_USE",
  "FACILITY_NO_CAPACITY",
  "FACILITY_BED_OCCUPIED",
  "FACILITY_RESIDENT_HAS_BED",
  "FACILITY_STAY_IMMUTABLE",
  "FACILITY_UNIT_ARCHIVED",
  "FACILITY_UNIT_OCCUPIED",
  "FACILITY_NOT_UNIT_STAFF",
  "FACILITY_CAPABILITY_REQUIRED",
  "RESIDENT_INVALID",
  "RESIDENT_INVALID_TRANSITION",
  "RESIDENT_GUARDIANSHIP_REQUIRED",
  "RESIDENT_EVENT_IMMUTABLE",
  "DUTY_NO_SHIFT",
  "DUTY_ALREADY_OPEN",
  "DUTY_NOT_OPEN",
  "DUTY_CLIENT_TIME_INVALID",
  "DUTY_CLIENT_ID_REUSED",
  "BREAK_GLASS_LIMIT",
  /* Faz B (CARE-HOME-API §11.9). */
  "ORDER_SELF_NOT_ALLOWED",
  "DOSE_SLOT_ALREADY_RESOLVED",
  "DOSE_VOID_EXPIRED",
  "DOSE_VOID_NOT_OWNER",
  "DOSE_VOID_CONTROLLED",
  "RESIDENT_MISMATCH",
  "WITNESS_INVALID",
  /* The console's as-needed dose (20270209000001); raised by the consumer dose rule too. */
  "OUT_OF_STOCK",
  /* Resident status (20270201000031). */
  "RESIDENT_NOT_FOUND",
  "RESIDENT_STATUS_INVALID",
  /* Gaps plan 2 (CARE-HOME-API §12.12). */
  "INCIDENT_CLOSED",
] as const;
export type FacilityErrorCode = (typeof FACILITY_ERROR_CODES)[number];

/** An `OrgError` (so the shared notices and hooks take it) that also says which facility code the server raised. */
export interface FacilityError extends OrgError { facilityCode: FacilityErrorCode | null }

const RAISE_EXCEPTION = "P0001";
/** The function, table or column is not on this database: the facility migrations are not applied there. */
const MISSING_CODES: readonly string[] = ["PGRST202", "PGRST205", "42883", "42P01", "42703"];
const isFacilityCode = (value: string): value is FacilityErrorCode => (FACILITY_ERROR_CODES as readonly string[]).includes(value);
const field = (error: unknown, name: "code" | "message"): string | null => (isRow(error) ? str(error[name]) : null);

export const isMissingOnServer = (error: unknown): boolean => MISSING_CODES.includes(field(error, "code") ?? "");
/** The same question about an error that is already mapped (its raw database code is kept). */
export const isMissingFunction = (error: OrgError | null | undefined): boolean => MISSING_CODES.includes(error?.dbCode ?? "");

/** Maps a PostgREST error to a facility code, or to what the shared mapper makes of it. Never throws. */
export function toFacilityError(error: unknown): FacilityError {
  const message = field(error, "message")?.trim() ?? "";
  if (field(error, "code") === RAISE_EXCEPTION && isFacilityCode(message)) {
    /* `UNKNOWN` without a database code: the shared notice prints the text of `messageKey` and no support line. */
    return { code: "UNKNOWN", messageKey: `facility.errors.${message}`, dbCode: null, facilityCode: message };
  }
  return { ...toOrgError(error), facilityCode: null };
}

export const facilityCodeOf = (error: OrgError | null | undefined): FacilityErrorCode | null =>
  error && "facilityCode" in error ? ((error as FacilityError).facilityCode ?? null) : null;

/** Told when the server says that facility mode is not there (switched off, or the functions do not exist). */
let onModeGone: (() => void) | null = null;
export function setModeGoneListener(listener: (() => void) | null): void {
  onModeGone = listener;
}

interface Reply { data: unknown; error: unknown }

async function once<T>(request: () => PromiseLike<Reply>, parse: (data: unknown) => T | null, isMissingModeGone = true): Promise<OrgResult<T>> {
  try {
    const { data, error } = await request();
    if (error) {
      const mapped = toFacilityError(error);
      if (mapped.facilityCode === "FACILITY_DISABLED" || (isMissingModeGone && isMissingOnServer(error))) onModeGone?.();
      return { ok: false, error: mapped };
    }
    const value = parse(data);
    return value === null ? { ok: false, error: toFacilityError(null) } : { ok: true, data: value };
  } catch (error: unknown) {
    return { ok: false, error: toFacilityError(error) };
  }
}

/** A facility RPC: one more try after ORG_BUSY (the shared rule), facility codes mapped, never throws. */
export const runFacility = <T>(request: () => PromiseLike<Reply>, parse: (data: unknown) => T | null): Promise<OrgResult<T>> => retryBusy(() => once(request, parse));

/**
 * A Faz B function (`…19`–`…25`): the same mapping, but a server that has facility mode and not yet these functions
 * fails this one read. The pages of the first migrations stay.
 */
export const runFacilityMed = <T>(request: () => PromiseLike<Reply>, parse: (data: unknown) => T | null): Promise<OrgResult<T>> => retryBusy(() => once(request, parse, false));

/** `{ <key>: uuid }` answers of the save functions. */
export const idOf = (key: string) => (data: unknown): string | null => (isRow(data) ? str(data[key]) : null);
/** Answers the console reads nothing from (void, or a status it does not show). */
export const anything = (): true => true;
export type { Row };
