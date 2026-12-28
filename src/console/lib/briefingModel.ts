import { FACILITY_PATHS } from "../routes/facilityPaths";
import { PATHS, withQuery } from "../routes/paths";
import { ALERT_KINDS } from "../types/org";
import type { BasisItem } from "../services/consoleAi";

/** `alertIds`: the alerts counted in the line; empty for work that is not an alert. */
export interface BriefingItem { code: string; count: number; oldestAt: string | null; alertIds: string[] }
export interface BriefingFacility { facilityId: string; name: string; serviceType: string | null; items: BriefingItem[] }
export interface Briefing { generatedAt: string; total: number; home: BriefingItem[]; facilities: BriefingFacility[] }

export type SectionKind = "home" | "care_center" | "rest_home";
export interface BriefingRow extends BriefingItem { facilityId: string | null; kind: SectionKind }
export interface BriefingSection { kind: SectionKind; facilityId: string | null; name: string; rows: BriefingRow[] }

export type RowTone = "sos" | "warning" | "info";
export const MAX_ROWS = 5;
const INFO_CODES: readonly string[] = ["consent_pending", "shift_unassigned", "care_plan_due", "incident_family_pending"];
export const hasOpenSos = (briefing: Briefing): boolean => [briefing.home, ...briefing.facilities.map((item) => item.items)].flat().some((item) => item.code === "sos" && item.count > 0);
export const toneOf = (code: string): RowTone => (code === "sos" ? "sos" : INFO_CODES.includes(code) ? "info" : "warning");

/** Work that is not an alert is dealt with on its own page; every other line opens the alerts behind it. */
const PAGE_OF: Readonly<Record<string, string>> = {
  shift_unassigned: PATHS.schedule,
  visitor_open: FACILITY_PATHS.visitors,
  consent_pending: FACILITY_PATHS.residents,
};
const ALERT_CODES: readonly string[] = [...ALERT_KINDS, "count_witness"];

/** Null = a code this console does not know, and is not listed. */
export function rowHref(code: string, kind: SectionKind, facilityId: string | null): string | null {
  if (code === "consent_pending" && kind === "home") return withQuery(PATHS.home, { view: "consent" });
  const page = PAGE_OF[code];
  if (page) return withQuery(page, { facility: page === PATHS.schedule ? null : facilityId });
  return ALERT_CODES.includes(code) ? withQuery(PATHS.alerts, { section: kind, facility: facilityId, code }) : null;
}

const sectionKind = (serviceType: string | null): SectionKind => (serviceType === "rest_home" ? "rest_home" : "care_center");

/** The non-empty sections, keeping only codes the console can name and open. */
export function sectionsOf(briefing: Briefing): BriefingSection[] {
  const make = (kind: SectionKind, facilityId: string | null, name: string, items: BriefingItem[]): BriefingSection => ({
    kind, facilityId, name,
    rows: items.filter((item) => rowHref(item.code, kind, facilityId) !== null).map((item) => ({ ...item, kind, facilityId })),
  });
  return [
    make("home", null, "", briefing.home),
    ...briefing.facilities.map((item) => make(sectionKind(item.serviceType), item.facilityId, item.name, item.items)),
  ].filter((section) => section.rows.length > 0);
}

/** At most five rows in all, in the server's order, but never a filled section without one. */
export function visibleSections(sections: readonly BriefingSection[]): BriefingSection[] {
  let spare = Math.max(0, MAX_ROWS - sections.length);
  return sections.map((section) => {
    const extra = Math.min(spare, section.rows.length - 1);
    spare -= extra;
    return { ...section, rows: section.rows.slice(0, 1 + extra) };
  });
}

/** What the card leaves out: kinds of work and pieces of work (codes the console cannot name are counted too). */
export function hiddenOf(briefing: Briefing, shown: readonly BriefingSection[]): { types: number; jobs: number } {
  const all = [briefing.home, ...briefing.facilities.map((item) => item.items)].flat();
  const rows = shown.flatMap((section) => section.rows);
  return {
    types: all.length - rows.length,
    jobs: Math.max(0, briefing.total - rows.reduce((sum, row) => sum + row.count, 0)),
  };
}

/** The line of one section; a mixed facility has two sections under one id. */
export function itemOf(briefing: Briefing, kind: SectionKind, facilityId: string | null, code: string): BriefingItem | undefined {
  const items = kind === "home" ? briefing.home : (briefing.facilities.find((facility) => facility.facilityId === facilityId && sectionKind(facility.serviceType) === kind)?.items ?? []);
  return items.find((item) => item.code === code);
}

/** Whether the list on screen still says what the summary was written from. */
export function hasListChanged(briefing: Briefing, total: number, basis: readonly BasisItem[]): boolean {
  if (total !== briefing.total) return true;
  return basis.some((item) => {
    return itemOf(briefing, item.section, item.facilityId, item.code)?.count !== item.count;
  });
}
