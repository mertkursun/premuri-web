/** Dates and times of the console: always the organization's time zone and the interface language (DESIGN-CONSOLE §11). */
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** `YYYY-MM-DD` of an instant in a time zone. */
export function localDay(at: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

/** Adds days to a `YYYY-MM-DD` value. */
export function addDays(day: string, amount: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + amount * DAY).toISOString().slice(0, 10);
}

/** The instant at which a local day starts in a time zone (two passes: safe across offset changes). */
export function startOfDay(day: string, timeZone: string): Date {
  const target = Date.parse(`${day}T00:00:00Z`);
  const offsetAt = (ms: number): number => {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(ms));
    const read = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
    return Date.UTC(read("year"), read("month") - 1, read("day"), read("hour"), read("minute")) - ms;
  };
  const guess = target - offsetAt(target);
  return new Date(target - offsetAt(guess));
}

/** Monday 00:00 to next Monday 00:00 around `now`. */
export function weekRange(now: Date, timeZone: string): { from: Date; to: Date } {
  const today = localDay(now, timeZone);
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const monday = addDays(today, -weekday);
  return { from: startOfDay(monday, timeZone), to: startOfDay(addDays(monday, 7), timeZone) };
}

export interface Formatter {
  time: (iso: string) => string;
  date: (iso: string) => string;
  dateTime: (iso: string) => string;
  /** A `YYYY-MM-DD` value, never shifted by a time zone. */
  day: (day: string) => string;
  weekday: (day: string) => string;
  /** "today 09:12", "yesterday 18:02", otherwise date and time. */
  dayTime: (iso: string, now?: Date) => string;
  ago: (iso: string, now?: Date) => string;
  daysLeft: (iso: string, now?: Date) => number;
  /** "3 h 59 min" / "3 sa 59 dk". */
  duration: (ms: number) => string;
  number: (value: number) => string;
}

export function createFormatter(locale: string, timeZone: string): Formatter {
  const make = (options: Intl.DateTimeFormatOptions, zone = timeZone) => new Intl.DateTimeFormat(locale, { timeZone: zone, ...options });
  const timeFormat = make({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const dateFormat = make({ day: "numeric", month: "short", year: "numeric" });
  const dayFormat = make({ day: "numeric", month: "short", year: "numeric" }, "UTC");
  const weekdayFormat = make({ weekday: "short" }, "UTC");
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" });
  const relativeDay = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const unit = (value: number, name: "hour" | "minute") => new Intl.NumberFormat(locale, { style: "unit", unit: name, unitDisplay: "short" }).format(value);
  const time = (iso: string) => timeFormat.format(new Date(iso));
  const date = (iso: string) => dateFormat.format(new Date(iso));
  return {
    time,
    date,
    dateTime: (iso) => `${date(iso)} ${time(iso)}`,
    day: (day) => dayFormat.format(new Date(`${day}T00:00:00Z`)),
    weekday: (day) => weekdayFormat.format(new Date(`${day}T00:00:00Z`)),
    dayTime: (iso, now = new Date()) => {
      const distance = Math.round((Date.parse(localDay(new Date(iso), timeZone)) - Date.parse(localDay(now, timeZone))) / DAY);
      return Math.abs(distance) <= 1 ? `${relativeDay.format(distance, "day")} ${time(iso)}` : `${date(iso)} ${time(iso)}`;
    },
    ago: (iso, now = new Date()) => {
      const passed = Math.max(0, now.getTime() - Date.parse(iso));
      if (passed < HOUR) return relative.format(-Math.floor(passed / MINUTE), "minute");
      if (passed < DAY) return relative.format(-Math.floor(passed / HOUR), "hour");
      return relative.format(-Math.floor(passed / DAY), "day");
    },
    daysLeft: (iso, now = new Date()) => Math.ceil((Date.parse(iso) - now.getTime()) / DAY),
    duration: (ms) => {
      const minutes = Math.max(0, Math.round(ms / MINUTE));
      const hours = Math.floor(minutes / 60);
      return [hours > 0 ? unit(hours, "hour") : null, hours === 0 || minutes % 60 > 0 ? unit(minutes % 60, "minute") : null].filter(Boolean).join(" ");
    },
    number: (value) => new Intl.NumberFormat(locale).format(value),
  };
}

/** Case-insensitive search that treats Turkish letters correctly (İ/i, I/ı) and ignores accents. */
export function fold(text: string): string {
  return text.toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/\p{M}/gu, "");
}

export const matches = (query: string, ...fields: readonly (string | null)[]): boolean => {
  const needle = fold(query.trim());
  return needle === "" || fields.some((field) => field !== null && fold(field).includes(needle));
};

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return [words[0], words.length > 1 ? words[words.length - 1] : undefined].map((word) => word?.charAt(0) ?? "").join("").toLocaleUpperCase("tr");
}

const PERSON_SLOTS = 4;
/** A stable colour slot for a person; the colour is never the only sign of who it is. */
export const personSlot = (id: string): number => [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % PERSON_SLOTS;

/** "Aralık 2026" for a month given as `YYYY-MM` or as a day of it; what was given comes back when it is not a month. */
export function monthName(month: string, locale: string): string {
  const at = new Date(`${month.slice(0, 7)}-01T00:00:00Z`);
  return Number.isNaN(at.getTime()) ? month : new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(at);
}
