/** DESIGN-CONSOLE §8.1 F3: one visible rule. The server's own policy (Supabase Auth settings) may add more. */
export const MIN_PASSWORD_LENGTH = 12;

export type PasswordProblem = "tooShort" | "mismatch" | null;

export function checkNewPassword(password: string, repeat: string): PasswordProblem {
  if (password.length < MIN_PASSWORD_LENGTH) return "tooShort";
  if (password !== repeat) return "mismatch";
  return null;
}
