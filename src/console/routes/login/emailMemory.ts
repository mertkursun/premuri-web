/** The e-mail of the last session in this tab, offered again after a timeout (DESIGN-CONSOLE §8.1 G6). Only the e-mail. */
const KEY = "pc.lastEmail";

export function rememberEmail(email: string | null): void {
  try {
    if (email) window.sessionStorage.setItem(KEY, email);
  } catch {
    /* Not remembered; the field simply starts empty. */
  }
}

export function recallEmail(): string {
  try {
    return window.sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const isEmail = (value: string): boolean => EMAIL_PATTERN.test(value.trim());
