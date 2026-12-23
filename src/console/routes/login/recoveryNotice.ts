/** After a backup-code sign-in the shell says how many codes are left, once (DESIGN-CONSOLE §8.2 M2). Only the count. */
const KEY = "pc.recoveryLeft";
export const LOW_RECOVERY_CODES = 2;

export function rememberRecoveryUse(remaining: number): void {
  try {
    window.sessionStorage.setItem(KEY, String(remaining));
  } catch {
    /* The notice is skipped. */
  }
}

export function clearRecoveryUse(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* Nothing stored. */
  }
}

/** The count left by the last backup-code sign-in (null when none was used in this tab). */
export function peekRecoveryUse(): number | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    const value = raw === null ? NaN : Number(raw);
    return Number.isInteger(value) && value >= 0 ? value : null;
  } catch {
    return null;
  }
}
