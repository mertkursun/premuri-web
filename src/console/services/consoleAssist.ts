import { isMissingFunction } from "./briefing";
import { isRow, num, run, str } from "./call";
import { refusal, type AiErrorCode } from "./consoleAi";
import type { OrgError } from "./errors";
import { getSupabase } from "./supabase";

/** Console AI, wave 2 (CONSOLE-AI-CONTRACT §8-§11): counts from SQL, questions and guide answers from the function. */
export const METRICS = [
  "visits_completed", "visits_missed", "alerts_by_kind", "incidents_by_kind", "residents_on_leave",
  "residents_in_hospital", "occupancy", "consent_pending", "patients_active", "staff_active",
] as const;
export type Metric = (typeof METRICS)[number];
/** `home_only`: home care only, without the residents of the facilities. */
export type ScopeFilter = Partial<Record<"facility_id" | "unit_id" | "team_id" | "area", string>> & { home_only?: true };

export interface MetricScopes {
  today: string;
  isFacilityMode: boolean;
  facilities: { id: string; name: string }[];
  units: { id: string; name: string; facilityId: string; facilityName: string }[];
  teams: { id: string; name: string }[];
  areas: string[];
}
export interface MetricResult {
  metric: Metric;
  from: string | null;
  to: string | null;
  value: number;
  total: number | null;
  breakdown: { code: string; count: number }[];
}
export interface NamedScope { type: string; name: string; facilityName: string | null; filter: ScopeFilter }

const rows = <T>(value: unknown, parse: (row: Record<string, unknown>) => T | null): T[] =>
  Array.isArray(value) ? value.flatMap((item) => (isRow(item) ? (parse(item) ?? []) : []) as T[]) : [];
const named = (row: Record<string, unknown>) => {
  const id = str(row.id);
  const name = str(row.name);
  return id && name ? { id, name } : null;
};

function parseScopes(data: unknown): MetricScopes | null {
  if (!isRow(data)) return null;
  const today = str(data.today);
  if (!today) return null;
  return {
    today,
    isFacilityMode: data.facility_mode === true,
    facilities: rows(data.facilities, named),
    units: rows(data.units, (row) => {
      const unit = named(row);
      const facilityId = str(row.facility_id);
      return unit && facilityId ? { ...unit, facilityId, facilityName: str(row.facility_name) ?? "" } : null;
    }),
    teams: rows(data.teams, named),
    areas: Array.isArray(data.areas) ? data.areas.filter((area): area is string => typeof area === "string") : [],
  };
}

function parseMetric(data: unknown): MetricResult | null {
  if (!isRow(data)) return null;
  const metric = METRICS.find((item) => item === data.metric);
  const value = num(data.value);
  if (!metric || value === null) return null;
  const breakdown = rows(data.breakdown, (row) => {
    const code = str(row.code);
    const count = num(row.count);
    return code && count !== null ? { code, count } : null;
  });
  return { metric, value, breakdown, total: num(data.total), from: str(data.from), to: str(data.to) };
}

/** Null where the server has no such function or has not released it: "Ask a number" is then not offered. */
export async function fetchMetricScopes(orgId: string): Promise<MetricScopes | null> {
  const result = await run(() => getSupabase().rpc("console_metric_scopes", { p_org_id: orgId }), parseScopes);
  if (result.ok) return result.data;
  if (isMissingFunction(result.error)) return null;
  throw result.error;
}

export interface MetricRequest { metric: Metric; from: string | null; to: string | null; scope: ScopeFilter }

export async function fetchMetric(orgId: string, { metric, from, to, scope }: MetricRequest): Promise<MetricResult> {
  const result = await run(() => getSupabase().rpc("console_metric", { p_org_id: orgId, p_metric: metric, p_from: from, p_to: to, p_scope: scope }), parseMetric);
  if (result.ok) return result.data;
  throw result.error satisfies OrgError;
}

export type AskAnswer =
  | { status: "answered"; result: MetricResult; scope: NamedScope | null }
  | { status: "ambiguous_scope"; metric: Metric; from: string | null; to: string | null; choices: NamedScope[] }
  | { status: "unsupported"; reason: "question" | "scope" };
export interface HelpSource { id: string; title: string }
export type HelpAnswer = { status: "answered"; answer: string; sources: HelpSource[] } | { status: "not_found" };
export type CallResult<T> = { ok: true; data: T } | { ok: false; code: AiErrorCode };

const parseScope = (value: unknown): NamedScope | null => {
  if (!isRow(value) || !isRow(value.filter)) return null;
  const name = str(value.name);
  const filter = Object.fromEntries(Object.entries(value.filter).filter(([, item]) => typeof item === "string")) as ScopeFilter;
  return name ? { type: str(value.type) ?? "", name, facilityName: str(value.facilityName), filter } : null;
};

function parseAsk(data: unknown): AskAnswer | null {
  if (!isRow(data)) return null;
  if (data.status === "unsupported") return { status: "unsupported", reason: data.reason === "scope" ? "scope" : "question" };
  if (data.status === "ambiguous_scope") {
    const metric = METRICS.find((item) => item === data.metric);
    const choices = rows(data.choices, parseScope);
    return metric && choices.length > 0 ? { status: "ambiguous_scope", metric, choices, from: str(data.from), to: str(data.to) } : null;
  }
  const result = data.status === "answered" ? parseMetric(data) : null;
  if (!result) return null;
  const scope = parseScope(data.scope);
  /* A scope the console cannot read must not be shown as the whole organisation. */
  return data.scope && !scope ? null : { status: "answered", result, scope };
}

function parseHelp(data: unknown): HelpAnswer | null {
  if (!isRow(data)) return null;
  if (data.status === "not_found") return { status: "not_found" };
  const answer = str(data.answer);
  const sources = rows(data.sources, (row) => {
    const id = str(row.id);
    return id ? { id, title: str(row.title) ?? id } : null;
  });
  return data.status === "answered" && answer && sources.length > 0 ? { status: "answered", answer, sources } : null;
}

const TIMEOUT_MS = 30_000;

async function invoke<T>(body: Record<string, unknown>, parse: (data: unknown) => T | null): Promise<CallResult<T>> {
  try {
    const { data, error } = await getSupabase().functions.invoke<unknown>("org-console-ai", { body, timeout: TIMEOUT_MS });
    if (error) return { ok: false, code: await refusal(error) };
    const parsed = parse(data);
    return parsed ? { ok: true, data: parsed } : { ok: false, code: "CONSOLE_AI_FAILED" };
  } catch {
    return { ok: false, code: "CONSOLE_AI_FAILED" };
  }
}

interface Question { orgId: string; question: string; locale: "tr" | "en" }

export const requestAsk = ({ orgId, question, locale }: Question) => invoke({ feature: "ask", orgId, question, locale }, parseAsk);
export const requestHelp = ({ orgId, question, locale, sectionIds }: Question & { sectionIds: string[] }) =>
  invoke({ feature: "help", orgId, question, locale, sectionIds }, parseHelp);
