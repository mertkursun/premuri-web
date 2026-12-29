const ZONE = "Europe/Istanbul";

export const dash = "—";

export const day = (value: string | null | undefined): string =>
  value ? new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: ZONE }).format(new Date(value)) : dash;

export const monthName = (month: string): string =>
  new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month.slice(0, 7)}-01T00:00:00Z`));

export const money = (value: number | null | undefined, currency: string | null | undefined): string =>
  value === null || value === undefined || !currency
    ? dash
    : new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(value);

/** `YYYY-MM-DD` today in Turkey. */
export const today = (now = new Date()): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

/** `YYYY-MM` of the month before the running one. */
export function previousMonth(now = new Date()): string {
  const [year = 0, month = 1] = today(now).split("-").map(Number);
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
}

/** A typed amount ("1200", "1200,50"); null when it is not one. */
export function parseAmount(value: string): number | null {
  const normal = value.trim().replace(",", ".");
  return /^\d{1,9}(\.\d{1,2})?$/.test(normal) ? Number(normal) : null;
}

export const dateTime = (value: string | null | undefined): string =>
  value ? new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short", timeZone: ZONE }).format(new Date(value)) : dash;

export const shortId = (id: string): string => id.slice(0, 8);
