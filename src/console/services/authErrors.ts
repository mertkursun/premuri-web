import { ConsoleConfigError } from "./supabase";

/** What went wrong in a sign-in, MFA or password step, as the UI needs to tell it (DESIGN-CONSOLE §8.1 G2–G8, §8.2). */
export type AuthFailure =
  | "invalid_credentials"
  | "email_not_confirmed"
  | "rate_limited"
  | "banned"
  | "network"
  | "config"
  | "wrong_code"
  | "recovery_unavailable"
  | "weak_password"
  | "same_password"
  | "link_expired"
  | "already_exists"
  | "unknown";

const BY_CODE: Readonly<Record<string, AuthFailure>> = {
  invalid_credentials: "invalid_credentials",
  email_not_confirmed: "email_not_confirmed",
  over_request_rate_limit: "rate_limited",
  over_email_send_rate_limit: "rate_limited",
  user_banned: "banned",
  mfa_verification_failed: "wrong_code",
  mfa_challenge_expired: "wrong_code",
  mfa_verification_rejected: "wrong_code",
  mfa_recovery_codes_verify_not_enabled: "recovery_unavailable",
  mfa_recovery_codes_enroll_not_enabled: "recovery_unavailable",
  mfa_recovery_codes_locked: "rate_limited",
  mfa_verified_factor_exists: "already_exists",
  weak_password: "weak_password",
  same_password: "same_password",
  otp_expired: "link_expired",
  flow_state_expired: "link_expired",
  session_not_found: "link_expired",
};

const HTTP_TOO_MANY = 429;

function field(error: unknown, key: string): unknown {
  return typeof error === "object" && error !== null ? (error as Record<string, unknown>)[key] : undefined;
}

/** Maps a Supabase Auth error (or a thrown value) to an `AuthFailure`. Never throws. */
export function toAuthFailure(error: unknown): AuthFailure {
  if (error instanceof ConsoleConfigError) return "config";
  const code = field(error, "code");
  if (typeof code === "string" && BY_CODE[code]) return BY_CODE[code];
  if (field(error, "status") === HTTP_TOO_MANY) return "rate_limited";
  const name = field(error, "name");
  if (name === "AuthRetryableFetchError" || error instanceof TypeError) return "network";
  return "unknown";
}
