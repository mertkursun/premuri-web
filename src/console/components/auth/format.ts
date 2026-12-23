/** Pure helpers of the auth components (kept apart from the components for fast refresh). */

/** Logo A · Halka (docs/design-v4/logo/mark-a-on-dark.svg): three arcs = the care team. */
export const ARCS = ["M29.13 9.9A15 15 0 0 1 35.49 33.64", "M26.6 38.77A15 15 0 0 1 9.9 29.13", "M9.9 18.87A15 15 0 0 1 18.87 9.9"] as const;

export const OTP_LENGTH = 6;

/** Keeps digits only: pasted spaces and dashes fall away. */
export const toDigits = (raw: string): string => raw.replace(/\D/g, "").slice(0, OTP_LENGTH);

/** Groups of four for reading aloud / typing ("JBSW Y3DP …"). */
export const groupKey = (secret: string): string => secret.replace(/\s/g, "").match(/.{1,4}/g)?.join(" ") ?? secret;

/** Two letters of the name for the initials tile ("Sarmaşık Evde Bakım" → "SE"). */
export function initials(name: string, locale: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? `${words[0][0]}${words[1][0]}` : name.slice(0, 2);
  return letters.toLocaleUpperCase(locale);
}

/** The backup-code text file and clipboard content: header, account, numbered codes. */
export function backupFileText(codes: readonly string[], lines: { header: string; account: string; note: string }): string {
  return [lines.header, lines.account, lines.note, "", ...codes.map((code, index) => `${index + 1}. ${code}`), ""].join("\n");
}
