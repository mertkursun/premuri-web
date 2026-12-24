import { localDay } from "../format";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** `HH:MM` of an instant in a time zone. */
export const localTime = (at: Date, timeZone: string): string => new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);

/** Difference to UTC in minutes at an instant. */
export function offsetMinutes(at: Date, timeZone: string): number {
  const wall = Date.parse(`${localDay(at, timeZone)}T${localTime(at, timeZone)}:00Z`);
  return Math.round((wall - Math.floor(at.getTime() / MINUTE) * MINUTE) / MINUTE);
}

/**
 * The instant of a wall-clock time. A time that happens twice (clocks go back) means the first one; a time that does not
 * exist (clocks go forward) moves on by the skipped hour.
 */
export function zonedInstant(day: string, time: string, timeZone: string): Date {
  const wall = Date.parse(`${day}T${time}:00Z`);
  const before = wall - offsetMinutes(new Date(wall - DAY), timeZone) * MINUTE;
  const after = wall - offsetMinutes(new Date(wall + DAY), timeZone) * MINUTE;
  const fits = [before, after].filter((ms) => localDay(new Date(ms), timeZone) === day && localTime(new Date(ms), timeZone) === time);
  return new Date(fits.length > 0 ? Math.min(...fits) : before);
}

/** "UTC+3", "UTC-3:30". */
export function utcLabel(at: Date, timeZone: string): string {
  const total = offsetMinutes(at, timeZone);
  const rest = Math.abs(total) % 60;
  return `UTC${total < 0 ? "-" : "+"}${Math.floor(Math.abs(total) / 60)}${rest ? `:${String(rest).padStart(2, "0")}` : ""}`;
}
