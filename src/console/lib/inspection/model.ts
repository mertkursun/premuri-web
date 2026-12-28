import type { TFunction } from "i18next";
import type { CsvCell } from "../csv";
import { INSPECTION_RULES, STAFF_RATIO, type InspectionRule, type RuleStatus, type SectionType } from "./rules";

export interface InspectionRow {
  rule: InspectionRule;
  status: RuleStatus;
  scope: "month" | "now";
  count: number;
  total: number;
  sampleType: "patient" | "member" | null;
  sampleIds: string[];
  sampleTotal: number;
}
export interface InspectionSection { type: SectionType; facilityId: string | null; name: string; rows: InspectionRow[] }
export interface Inspection { month: string; generatedAt: string; sections: InspectionSection[] }

export type Translate = TFunction<"consoleAi", undefined>;

/** Catalogue order, so that printing, CSV and another month never move a line. */
export const inOrder = (rows: readonly InspectionRow[]): InspectionRow[] => [...rows].sort((a, b) => INSPECTION_RULES.indexOf(a.rule) - INSPECTION_RULES.indexOf(b.rule));

/** A mixed facility comes as two sections under one id, one per kind of work. */
export const sectionKey = (section: InspectionSection): string => `${section.facilityId ?? "home"}:${section.type}`;

/** One entry per facility, however many sections it has. */
export const facilitiesOf = (sections: readonly InspectionSection[]): { id: string; name: string }[] =>
  [...new Map(sections.flatMap((section) => (section.facilityId ? [[section.facilityId, { id: section.facilityId, name: section.name }] as const] : []))).values()];

export function sectionName(t: Translate, section: InspectionSection): string {
  if (section.type === "home") return t("inspection.home");
  return t(section.type === "rest_home" ? "inspection.restHome" : "inspection.careCenter", { name: section.name });
}

export function ruleName(t: Translate, rule: InspectionRule, type: SectionType): string {
  if (rule === "consent_incomplete" && type !== "home") return t("inspection.rule.consent_incomplete_resident");
  if (rule !== "staff_ratio") return t(`inspection.rule.${rule}`);
  const ratio = STAFF_RATIO[type];
  return ratio ? t("inspection.rule.staff_ratio", { ratio }) : t("inspection.rule.staff_ratio_plain");
}

/** Checks, not their units: patients, visits and duties are never added together. */
export const gapCount = (sections: readonly InspectionSection[]): number => sections.flatMap((section) => section.rows).filter((row) => row.status === "missing").length;

export const hasFigures = (row: InspectionRow): boolean => row.status !== "not_tracked" && row.status !== "no_data" && row.rule !== "service_statement";

/** A past month nothing was written in: every check of the month says so. */
export function isEmptyMonth(sections: readonly InspectionSection[]): boolean {
  const monthly = sections.flatMap((section) => section.rows).filter((row) => row.scope === "month" && row.status !== "not_tracked" && row.rule !== "service_statement");
  return monthly.length > 0 && monthly.every((row) => row.status === "no_data");
}

/** `yyyy-mm` of the months the page offers: this one and the eleven before it. */
export function monthOptions(today: string): string[] {
  const [year = 0, month = 1] = today.split("-").map(Number);
  return Array.from({ length: 12 }, (_, back) => new Date(Date.UTC(year, month - 1 - back, 1)).toISOString().slice(0, 7));
}

export const monthName = (month: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

/** The names behind a row, "; "-joined for the file; `nameOf` answers null for an id that cannot be named. */
export function csvRows(t: Translate, sections: readonly InspectionSection[], scopeText: (row: InspectionRow) => string, nameOf: (type: "patient" | "member", id: string) => string | null): CsvCell[][] {
  return sections.flatMap((section) =>
    section.rows.map((row): CsvCell[] => {
      const names = row.sampleType ? row.sampleIds.map((id) => nameOf(row.sampleType as "patient" | "member", id) ?? t("inspection.unreadable")) : [];
      const rest = row.sampleTotal - row.sampleIds.length;
      return [
        sectionName(t, section),
        ruleName(t, row.rule, section.type),
        t(`inspection.state.${row.status}`),
        hasFigures(row) ? row.count : null,
        hasFigures(row) ? row.total : null,
        scopeText(row),
        [...names, ...(rest > 0 ? [t("inspection.morePatient", { count: rest })] : [])].join("; "),
      ];
    }),
  );
}
