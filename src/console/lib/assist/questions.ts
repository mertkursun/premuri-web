import { FACILITY_PATHS } from "../../routes/facilityPaths";
import { PATHS, withQuery } from "../../routes/paths";
import type { Metric, MetricScopes, ScopeFilter } from "../../services/consoleAssist";

export type OrgKind = "home" | "care_center" | "rest_home";
/** `code`: the question counts one kind out of the metric's breakdown. */
export interface Question { id: string; metric: Metric; code?: string }

const Q = {
  visitsMissed: { id: "visitsMissed", metric: "visits_missed" },
  visitsDone: { id: "visitsDone", metric: "visits_completed" },
  okMissed: { id: "okMissed", metric: "alerts_by_kind", code: "checkin_missed" },
  sos: { id: "sos", metric: "alerts_by_kind", code: "sos" },
  consent: { id: "consent", metric: "consent_pending" },
  patients: { id: "patients", metric: "patients_active" },
  falls: { id: "falls", metric: "incidents_by_kind", code: "fall" },
  incidents: { id: "incidents", metric: "incidents_by_kind" },
  hospital: { id: "hospital", metric: "residents_in_hospital" },
  leave: { id: "leave", metric: "residents_on_leave" },
  occupancy: { id: "occupancy", metric: "occupancy" },
  staff: { id: "staff", metric: "staff_active" },
} satisfies Record<string, Question>;

const BY_KIND: Record<OrgKind, readonly Question[]> = {
  home: [Q.visitsMissed, Q.okMissed, Q.consent, Q.visitsDone, Q.sos, Q.patients],
  care_center: [Q.falls, Q.hospital, Q.occupancy, Q.leave, Q.incidents, Q.staff],
  rest_home: [Q.leave, Q.incidents, Q.occupancy, Q.hospital, Q.consent, Q.staff],
};

export interface Facility { id: string; name: string; kind: OrgKind }
export interface QuestionGroup { key: string; kind: OrgKind; facilityName: string | null; filter: ScopeFilter; questions: Question[] }

/** Whether the server can count this question inside the chosen scope; a wider number is never given instead. */
function fits({ metric }: Question, kind: OrgKind, scope: ScopeFilter): boolean {
  if (scope.unit_id) return kind !== "home";
  if (metric === "occupancy") return !scope.team_id && !scope.area;
  return !(metric === "staff_active" && scope.area);
}

/**
 * The prepared questions by kind of organisation: home care as one group, every facility as its own, counted within
 * that facility. Kinds are never added together.
 */
export function questionGroups(input: { hasHomeCare: boolean; facilities: readonly Facility[]; scopes: MetricScopes; scope: ScopeFilter; isCoordinator?: boolean }): QuestionGroup[] {
  const { hasHomeCare, scopes, scope, isCoordinator = false } = input;
  const facilities = scopes.isFacilityMode ? input.facilities : [];
  const unit = scopes.units.find((item) => item.id === scope.unit_id);
  const isAlone = !hasHomeCare && facilities.length === 1;
  const groups: QuestionGroup[] = [
    ...(hasHomeCare ? [{ key: "home", kind: "home" as const, facilityName: null, filter: { ...scope, home_only: true as const }, questions: [...BY_KIND.home] }] : []),
    ...facilities
      .filter((facility) => !unit || facility.id === unit.facilityId)
      .map((facility) => ({
        key: facility.id,
        kind: facility.kind,
        facilityName: facility.name,
        filter: isAlone ? scope : { ...scope, facility_id: facility.id },
        questions: [...BY_KIND[facility.kind]],
      })),
  ];
  return groups.map((group) => ({ ...group, questions: group.questions.filter((item) => fits(item, group.kind, scope) && !(isCoordinator && item.metric === "staff_active")) })).filter((group) => group.questions.length > 0);
}

/** The facility a filter stands inside, named directly or through its unit. */
export const facilityOfFilter = (filter: ScopeFilter, scopes: MetricScopes): string | null =>
  filter.facility_id ?? scopes.units.find((unit) => unit.id === filter.unit_id)?.facilityId ?? null;

export const PERIODS = ["thisMonth", "lastMonth", "last3", "last12"] as const;
export type Period = (typeof PERIODS)[number];

/** Both ends included, counted from the organisation's own day. */
export function periodRange(period: Period, today: string): { from: string; to: string } {
  const [year = 0, month = 1] = today.split("-").map(Number);
  const day = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
  if (period === "lastMonth") return { from: day(year, month - 2, 1), to: day(year, month - 1, 0) };
  const back = period === "last12" ? 11 : period === "last3" ? 2 : 0;
  return { from: day(year, month - 1 - back, 1), to: today };
}

export interface RecordsLink {
  href: string;
  /** Whether the page lists exactly what was counted. Where not, the answer has to say so. */
  isExact: boolean;
}

/**
 * The records page of a number, carrying whatever filter that page reads from its address. No page takes a period, and
 * only the bed map, the residents' tabs and the staff list can show the counted set itself.
 */
export function recordsLink(metric: Metric, kind: OrgKind, scope: ScopeFilter, scopes: MetricScopes): RecordsLink {
  const facilityId = facilityOfFilter(scope, scopes);
  const facility = (path: string, more: Record<string, string | null> = {}) => withQuery(path, { facility: facilityId, ...more });
  const isOneFacility = facilityId !== null || scopes.facilities.length === 1;
  const isUnnarrowed = !scope.team_id && !scope.area;
  const current = (href: string): RecordsLink => ({ href, isExact: false });
  switch (metric) {
    case "visits_completed":
      return current(PATHS.visits);
    case "visits_missed":
    case "alerts_by_kind":
      return current(PATHS.alerts);
    case "incidents_by_kind":
      return current(facility(FACILITY_PATHS.incidents));
    case "residents_on_leave":
    case "residents_in_hospital":
      return current(facility(FACILITY_PATHS.residents, { tab: "away" }));
    case "occupancy":
      return { href: facility(FACILITY_PATHS.beds, { unit: scope.unit_id ?? null }), isExact: isOneFacility && isUnnarrowed };
    case "consent_pending":
      if (kind === "home") return current(withQuery(PATHS.home, { view: "consent" }));
      return { href: facility(FACILITY_PATHS.residents, { tab: "pending" }), isExact: isOneFacility && isUnnarrowed && !scope.unit_id };
    case "patients_active":
      return current(kind === "home" ? withQuery(PATHS.home, { view: "manage" }) : facility(FACILITY_PATHS.residents));
    case "staff_active":
      return { href: PATHS.staff, isExact: Object.keys(scope).length === 0 };
  }
}

export type PageId = "visits" | "alerts" | "incidents" | "residents" | "beds" | "consent" | "patients" | "staff";
export function recordsPage(metric: Metric, kind: OrgKind): PageId {
  if (metric === "visits_completed") return "visits";
  if (metric === "visits_missed" || metric === "alerts_by_kind") return "alerts";
  if (metric === "incidents_by_kind") return "incidents";
  if (metric === "occupancy") return "beds";
  if (metric === "staff_active") return "staff";
  if (metric === "consent_pending") return kind === "home" ? "consent" : "residents";
  if (metric === "patients_active") return kind === "home" ? "patients" : "residents";
  return "residents";
}
