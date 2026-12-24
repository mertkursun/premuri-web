import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useOrg } from "../auth/orgContext";
import { localDay } from "../lib/format";
import { countedDays, factGroups, isRunningMonth, summaryLine, SUMMARY_COLUMNS, type FactGroup } from "../lib/reports/model";
import type { MonthReport } from "../types/org";
import { useNow } from "./useNow";
import { useOrgScope } from "./useOrgScope";

/** Texts of the monthly reports in the interface language, for the page, the CSV and the PDF. */
export function useReportWords() {
  const { t, i18n } = useTranslation("console");
  const { timeZone, format } = useOrgScope();
  const orgName = useOrg().selected?.orgName ?? "";
  const locale = i18n.language;
  const today = localDay(useNow(), timeZone);
  const monthFormat = useMemo(() => new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }), [locale]);
  const month = (day: string) => monthFormat.format(new Date(`${day}T00:00:00Z`));
  const monthLabel = (day: string) => (isRunningMonth(day, today) ? t("reports.running", { month: month(day) }) : month(day));
  const groups = (report: MonthReport, day: string): FactGroup[] => factGroups(report, countedDays(day, today), { t: (key, values) => t(key, values ?? {}), number: format.number, duration: format.duration });
  const common = () => ({ orgName, locale, note: t("reports.note"), footer: t("reports.footer", { time: format.dateTime(new Date().toISOString()) }) });
  return {
    orgName,
    today,
    monthLabel,
    groups,
    patientPdf: (report: MonthReport, day: string) => ({
      ...common(),
      title: t("reports.title"),
      patient: report.patientName,
      meta: [monthLabel(day), report.externalRef ? t("reports.refNo", { ref: report.externalRef }) : null].filter(Boolean).join(" · "),
      groups: groups(report, day),
    }),
    summaryHeader: SUMMARY_COLUMNS.map((id) => t(`reports.column.${id}`)),
    orgPdf: (rows: readonly MonthReport[], day: string) => ({
      ...common(),
      title: t("reports.orgTitle"),
      meta: t("reports.orgMeta", { month: monthLabel(day), count: rows.length }),
      header: SUMMARY_COLUMNS.map((id) => t(`reports.column.${id}`)),
      lines: rows.map((row) => summaryLine(row).map((value) => (value === null ? t("common.none") : typeof value === "number" ? format.number(value) : value))),
    }),
  };
}
export type ReportWordsState = ReturnType<typeof useReportWords>;
