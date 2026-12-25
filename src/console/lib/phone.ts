/** E.164 as the server checks it (`^\+[1-9][0-9]{6,14}$`). */
const E164 = /^\+[1-9][0-9]{6,14}$/;
export const AREA_MAX = 40;
export const LINE_LABEL_MAX = 40;

/** Spaces, dashes, dots and brackets are for the eye; `null` = not a number with its country code. */
export function toE164(input: string): string | null {
  const value = input.replace(/[\s\-.()]/g, "");
  return E164.test(value) ? value : null;
}
