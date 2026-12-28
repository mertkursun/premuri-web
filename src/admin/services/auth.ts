import { getSupabase } from "./supabase";

export type AuthError = "rate" | "code" | "network" | "generic";
export type AuthResult<T> = { ok: true; data: T } | { ok: false; error: AuthError };

const failure = (error: unknown): AuthError => {
  const { status, code } = (error ?? {}) as { status?: number; code?: string };
  if (status === 429) return "rate";
  if (code === "mfa_verification_failed" || code === "otp_expired") return "code";
  if (status === 0 || error instanceof TypeError) return "network";
  return "generic";
};

async function run<T>(call: () => Promise<AuthResult<T>>): Promise<AuthResult<T>> {
  try {
    return await call();
  } catch (error: unknown) {
    return { ok: false, error: failure(error) };
  }
}

const done = <T,>(data: T): AuthResult<T> => ({ ok: true, data });
const failed = <T,>(error: unknown): AuthResult<T> => ({ ok: false, error: failure(error) });

/** Never creates an account, and never says whether the address has one. */
export const sendEmailCode = (email: string): Promise<AuthResult<true>> =>
  run(async () => {
    const { error } = await getSupabase().auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    const kind = error ? failure(error) : null;
    return kind === "rate" || kind === "network" ? { ok: false, error: kind } : done(true as const);
  });

export const verifyEmailCode = (email: string, token: string): Promise<AuthResult<true>> =>
  run(async () => {
    const { error } = await getSupabase().auth.verifyOtp({ email, token, type: "email" });
    if (!error) return done(true as const);
    const kind = failure(error);
    return { ok: false, error: kind === "rate" || kind === "network" ? kind : "code" };
  });

/** `none`: signed out. `aal1`: the second step is still open. */
export type Assurance = "none" | "aal1" | "aal2";

export const readAssurance = (): Promise<AuthResult<Assurance>> =>
  run(async () => {
    const auth = getSupabase().auth;
    const { data: session } = await auth.getSession();
    if (!session.session) return done<Assurance>("none");
    const { data, error } = await auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) return failed(error);
    return done<Assurance>(data.currentLevel === "aal2" ? "aal2" : "aal1");
  });

export interface TotpStart {
  factorId: string;
  /** Only when the factor is being set up now. */
  setup: { qrCode: string; secret: string } | null;
}

/** The verified factor, or a new enrolment (leftovers of an abandoned one are removed first). */
export const startTotp = (): Promise<AuthResult<TotpStart>> =>
  run(async () => {
    const mfa = getSupabase().auth.mfa;
    const listed = await mfa.listFactors();
    if (listed.error) return failed(listed.error);
    const totp = listed.data.all.filter((factor) => factor.factor_type === "totp");
    const verified = totp.find((factor) => factor.status === "verified");
    if (verified) return done<TotpStart>({ factorId: verified.id, setup: null });
    await Promise.all(totp.map((factor) => mfa.unenroll({ factorId: factor.id })));
    const { data, error } = await mfa.enroll({ factorType: "totp", friendlyName: "Premuri Yönetim" });
    if (error) return failed(error);
    return done<TotpStart>({ factorId: data.id, setup: { qrCode: data.totp.qr_code, secret: data.totp.secret } });
  });

export const verifyTotp = (factorId: string, code: string): Promise<AuthResult<true>> =>
  run(async () => {
    const { error } = await getSupabase().auth.mfa.challengeAndVerify({ factorId, code });
    return error ? failed(error) : done(true as const);
  });

export async function signOut(): Promise<void> {
  try {
    await getSupabase().auth.signOut({ scope: "local" });
  } catch {
    /* The local session is cleared even when the server call fails. */
  }
}
