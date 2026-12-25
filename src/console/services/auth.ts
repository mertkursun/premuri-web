import type { Session } from "@supabase/supabase-js";
import { toAuthFailure, type AuthFailure } from "./authErrors";
import { getSupabase } from "./supabase";

export type Result<T> = { ok: true; data: T } | { ok: false; failure: AuthFailure };

const ok = <T,>(data: T): Result<T> => ({ ok: true, data });
const fail = <T,>(error: unknown): Result<T> => ({ ok: false, failure: toAuthFailure(error) });

/** Runs a Supabase Auth call and folds its `{ data, error }` and anything it throws into a `Result`. */
async function run<T>(call: () => Promise<{ data: unknown; error: unknown }>, pick: (data: unknown) => T): Promise<Result<T>> {
  try {
    const { data, error } = await call();
    return error ? fail(error) : ok(pick(data));
  } catch (error: unknown) {
    return fail(error);
  }
}

const TOTP_NAME = "Premuri Konsol";

export interface TotpEnrollment {
  factorId: string;
  qrCode: string;
  secret: string;
  uri: string;
}

export interface FactorSummary {
  totpFactorId: string | null;
  hasRecoveryCodes: boolean;
}

export const signInWithPassword = (email: string, password: string): Promise<Result<Session | null>> =>
  run(() => getSupabase().auth.signInWithPassword({ email, password }), (d) => (d as { session: Session | null }).session);

export async function signOut(scope: "local" | "others" = "local"): Promise<void> {
  try {
    await getSupabase().auth.signOut({ scope });
  } catch {
    /* A failed server call still clears the local session (sessionStorage); nothing else to undo. */
  }
}

/** The verified TOTP factor (first one) and whether recovery codes exist. */
export const fetchFactors = (): Promise<Result<FactorSummary>> =>
  run(() => getSupabase().auth.mfa.listFactors(), (d) => {
    const all = (d as { all: { id: string; factor_type: string; status: string }[] }).all;
    const verified = all.filter((f) => f.status === "verified");
    return {
      totpFactorId: verified.find((f) => f.factor_type === "totp")?.id ?? null,
      hasRecoveryCodes: verified.some((f) => f.factor_type === "recovery_code"),
    };
  });

/** Starts a TOTP enrolment; unverified leftovers of an abandoned attempt are removed first (their name would clash). */
export async function enrollTotp(): Promise<Result<TotpEnrollment>> {
  try {
    const auth = getSupabase().auth;
    const listed = await auth.mfa.listFactors();
    const stale = listed.data?.all.filter((f) => f.factor_type === "totp" && f.status === "unverified") ?? [];
    await Promise.all(stale.map((f) => auth.mfa.unenroll({ factorId: f.id })));
    const { data, error } = await auth.mfa.enroll({ factorType: "totp", friendlyName: TOTP_NAME });
    if (error) return fail(error);
    return ok({ factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret, uri: data.totp.uri });
  } catch (error: unknown) {
    return fail(error);
  }
}

export const verifyTotp = (factorId: string, code: string): Promise<Result<true>> =>
  run(() => getSupabase().auth.mfa.challengeAndVerify({ factorId, code }), () => true as const);

export const verifyRecoveryCode = (code: string): Promise<Result<true>> =>
  run(() => getSupabase().auth.mfa.recoveryCodes.verify({ code }), () => true as const);

export const generateRecoveryCodes = (): Promise<Result<string[]>> =>
  run(() => getSupabase().auth.mfa.recoveryCodes.generate(), (d) => (d as { codes: string[] }).codes);

/** A new set in place of the old one, whose unused codes stop working at once. An account without codes gets its first set. */
export async function renewRecoveryCodes(hasCodes: boolean): Promise<Result<string[]>> {
  const codes = (d: unknown) => (d as { codes: string[] }).codes;
  const regenerate = () => run(() => getSupabase().auth.mfa.recoveryCodes.regenerate(), codes);
  if (hasCodes) return regenerate();
  const first = await generateRecoveryCodes();
  /* Another tab created the set meanwhile. */
  return !first.ok && first.failure === "already_exists" ? regenerate() : first;
}

export const fetchRecoveryRemaining = (): Promise<Result<number>> =>
  run(() => getSupabase().auth.mfa.recoveryCodes.getStatus(), (d) => (d as { remaining: number }).remaining);

export const requestPasswordReset = (email: string, redirectTo: string): Promise<Result<true>> =>
  run(() => getSupabase().auth.resetPasswordForEmail(email, { redirectTo }), () => true as const);

export const updatePassword = (password: string): Promise<Result<true>> =>
  run(() => getSupabase().auth.updateUser({ password }), () => true as const);
