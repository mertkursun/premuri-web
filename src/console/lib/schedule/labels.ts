/** Day and week labels of the schedule. Days are calendar values, so they are formatted in UTC and never shift. */
export interface DayLabels {
  /** "Mon 21" / "Pzt 21". */
  column: (day: string) => string;
  /** "Friday, 25 December" / "25 Aralık Cuma". */
  long: (day: string) => string;
  /** "21–27 December 2026". */
  range: (from: string, to: string) => string;
}

const at = (day: string): Date => new Date(`${day}T00:00:00Z`);

export function createDayLabels(locale: string): DayLabels {
  const tag = locale === "en" ? "en-GB" : locale;
  const make = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(tag, { timeZone: "UTC", ...options });
  const weekday = make({ weekday: "short" });
  const number = make({ day: "numeric" });
  const long = make({ weekday: "long", day: "numeric", month: "long" });
  const range = make({ day: "numeric", month: "long", year: "numeric" });
  return {
    column: (day) => `${weekday.format(at(day))} ${number.format(at(day))}`,
    long: (day) => long.format(at(day)),
    range: (from, to) => range.formatRange(at(from), at(to)),
  };
}
