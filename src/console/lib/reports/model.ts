import type { MonthReport } from "../../types/org";
import { addMonths, firstOfMonth } from "../dateRange";

/**
 * What a monthly status report says (ENTERPRISE-PRD §5.6). The counting rule is the mobile report's
 * (`lib/doctorReport/adherence.ts › missedDoses`): a declined dose is a decision, so it is neither given nor missed, and the
 * missed count is an estimate from doses nobody recorded. No percentages.
 */
export const REPORT_MONTHS = 12;

/** Doses of a running month whose time has not come yet: planned, but none of the three outcomes. */
export const pendingDoses = (report: Pick<MonthReport, "dosesPlanned" | "dosesGiven" | "dosesDeclined" | "dosesMissed">): number =>
  Math.max(0, report.dosesPlanned - report.dosesGiven - report.dosesDeclined - report.dosesMissed);

/** First days of the months offered, newest first; the running month is included. */
export const reportMonths = (today: string): string[] => Array.from({ length: REPORT_MONTHS }, (_, index) => addMonths(today, -index));
export const isRunningMonth = (month: string, today: string): boolean => month === firstOfMonth(today);

/** Days of the month that have begun; all of them for a closed month. */
export function countedDays(month: string, today: string): number {
  if (isRunningMonth(month, today)) return Number(today.slice(8, 10));
  return Math.round((Date.parse(addMonths(month, 1)) - Date.parse(month)) / 86_400_000);
}

export type FactId = "planned" | "given" | "declined" | "missed" | "pending" | "checkins" | "sos" | "escalations" | "visits" | "visitTime" | "shifts";
export interface Fact { id: FactId; label: string; value: string }
export interface FactGroup { id: "doses" | "checkins" | "visits"; title: string; facts: Fact[] }

export interface ReportWords {
  t: (key: string, values?: Record<string, unknown>) => string;
  number: (value: number) => string;
  duration: (ms: number) => string;
}

const MINUTE = 60_000;

/** The report's lines in order: the preview, the printout and the PDF all show exactly these. */
export function factGroups(report: MonthReport, days: number, words: ReportWords): FactGroup[] {
  const { t, number } = words;
  const fact = (id: FactId, value: string): Fact => ({ id, label: t(`reports.fact.${id}`), value });
  const pending = pendingDoses(report);
  return [
    {
      id: "doses",
      title: t("reports.group.doses"),
      facts: [
        fact("planned", number(report.dosesPlanned)),
        fact("given", number(report.dosesGiven)),
        fact("declined", number(report.dosesDeclined)),
        fact("missed", number(report.dosesMissed)),
        ...(pending > 0 ? [fact("pending", number(pending))] : []),
      ],
    },
    {
      id: "checkins",
      title: t("reports.group.checkins"),
      facts: [fact("checkins", t("reports.ofDays", { done: number(report.checkinDays), days: number(days) })), fact("sos", number(report.sosCount)), fact("escalations", number(report.escalationCount))],
    },
    {
      id: "visits",
      title: t("reports.group.visits"),
      facts: [
        fact("visits", number(report.visitCount)),
        fact("visitTime", words.duration(report.visitMinutes * MINUTE)),
        fact("shifts", t("reports.ofShifts", { done: number(report.shiftsWithVisit), planned: number(report.shiftsPlanned) })),
      ],
    },
  ];
}

export const SUMMARY_COLUMNS = ["patient", "ref", "planned", "given", "declined", "missed", "checkins", "sos", "escalations", "visits", "visitMinutes", "shiftsPlanned", "shiftsWithVisit"] as const;
/** One line per patient for the organization CSV and PDF; plain numbers, so a spreadsheet can sum them. */
export const summaryLine = (r: MonthReport): (string | number | null)[] => [
  r.patientName, r.externalRef, r.dosesPlanned, r.dosesGiven, r.dosesDeclined, r.dosesMissed, r.checkinDays, r.sosCount, r.escalationCount, r.visitCount, r.visitMinutes, r.shiftsPlanned, r.shiftsWithVisit,
];
