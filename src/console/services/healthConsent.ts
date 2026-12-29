import { isRow, str } from "./call";
import { getSupabase } from "./supabase";

/**
 * The recorded permission to send health text (CONSOLE-AI-CONTRACT, wave 4), apart from the account's AI permission
 * and withdrawable on its own.
 */
/** The version of the words `AiHealthNotice` shows: raise it together with that text and the server's version. */
export const HEALTH_CONSENT_VERSION = "1";

export interface HealthConsent { isGranted: boolean; requiredVersion: string; grantedAt: string | null }

/** Null when it could not be read: the server then refuses the send by itself. */
export async function fetchHealthConsent(): Promise<HealthConsent | null> {
  try {
    const { data, error } = await getSupabase().rpc("console_health_consent");
    if (error || !isRow(data)) return null;
    const requiredVersion = str(data.required_version);
    return requiredVersion ? { isGranted: data.granted === true, requiredVersion, grantedAt: str(data.granted_at) } : null;
  } catch {
    return null;
  }
}

const isDone = async (request: () => PromiseLike<{ error: unknown }>): Promise<boolean> => {
  try {
    return !(await request()).error;
  } catch {
    return false;
  }
};
export const grantHealthConsent = (version: string): Promise<boolean> => isDone(() => getSupabase().rpc("console_grant_health_consent", { p_version: version }));
export const withdrawHealthConsent = (): Promise<boolean> => isDone(() => getSupabase().rpc("console_withdraw_health_consent"));
