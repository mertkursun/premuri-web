import type { SectionKind } from "../lib/briefingModel";
import { isMissingFunction } from "./briefing";
import { isRow, num, run, str } from "./call";
import { getSupabase } from "./supabase";

const SECTION_KINDS: readonly SectionKind[] = ["home", "care_center", "rest_home"];

/** Console AI, wave 1 (CONSOLE-AI-CONTRACT §1, §4, §5). */
export const AI_CONSENT_VERSION = "1";
export const AI_ERROR_CODES = [
  "CONSOLE_AI_OFF", "CONSOLE_AI_FEATURE_OFF", "CONSOLE_AI_HEALTH_OFF", "ORG_DEMO_READ_ONLY", "ORG_CONTRACT_INACTIVE",
  "CONSOLE_AI_QUOTA", "CONSOLE_AI_RATE", "CONSOLE_AI_FAILED", "CONSOLE_AI_MISMATCH", "CONSOLE_AI_EMPTY", "AI_CONSENT_REQUIRED", "NOT_ALLOWED",
  "CONSOLE_AI_TOO_LONG", "FAMILY_NOT_ALLOWED", "ORG_CONSENT_REQUIRED", "HEALTH_TEXT_CONSENT_REQUIRED", "NOT_FOUND",
] as const;
export type AiErrorCode = (typeof AI_ERROR_CODES)[number];
const SUMMARY_TIMEOUT_MS = 30_000;

export interface AiState {
  features: string[];
  /** "ok" or why there is no AI right now. */
  ai: "ok" | AiErrorCode;
  isAiEnabled: boolean;
  isDemo: boolean;
  /** Wave 4: features that send health text are released for this organisation. */
  isHealthOn: boolean;
  used: number;
  limit: number;
  dailyLimit: number;
  resetsOn: string | null;
}

function parseState(data: unknown): AiState | null {
  if (!isRow(data) || !Array.isArray(data.features)) return null;
  const ai = data.ai === "ok" ? "ok" : (AI_ERROR_CODES.find((code) => code === data.ai) ?? "CONSOLE_AI_OFF");
  return {
    features: data.features.filter((item): item is string => typeof item === "string"),
    ai,
    isAiEnabled: data.ai_enabled === true,
    isDemo: data.demo === true,
    isHealthOn: data.health === true,
    used: num(data.used) ?? 0,
    limit: num(data.limit) ?? 0,
    dailyLimit: num(data.daily_limit) ?? 0,
    resetsOn: str(data.resets_on),
  };
}

/** Null when the server does not answer (not installed, refused, unreachable): the console then stays as it was. */
export async function fetchAiState(orgId: string): Promise<AiState | null> {
  const result = await run(() => getSupabase().rpc("console_ai_state", { p_org_id: orgId }), parseState);
  if (result.ok) return result.data;
  if (isMissingFunction(result.error)) return null;
  throw result.error;
}

export interface AiConsent { isCurrent: boolean; grantedAt: string | null }

/** The signed-in person's own account consent; null when it could not be read. */
export async function fetchAiConsent(userId: string): Promise<AiConsent | null> {
  const result = await run(
    () => getSupabase().from("user_consents").select("version, granted_at, withdrawn_at").eq("user_id", userId).eq("kind", "ai").maybeSingle(),
    (data) => {
      if (data === null || data === undefined) return { isCurrent: false, grantedAt: null };
      if (!isRow(data)) return null;
      return { isCurrent: data.version === AI_CONSENT_VERSION && data.withdrawn_at === null, grantedAt: str(data.granted_at) };
    },
  );
  return result.ok ? result.data : null;
}

/* Both answer with nothing the console uses (the row is read again when it matters). */
const isDone = async (request: () => PromiseLike<{ error: unknown }>): Promise<boolean> => {
  try {
    return !(await request()).error;
  } catch {
    return false;
  }
};
export const grantAiConsent = (): Promise<boolean> => isDone(() => getSupabase().rpc("grant_user_consent", { p_kind: "ai", p_version: AI_CONSENT_VERSION }));
export const withdrawAiConsent = (): Promise<boolean> => isDone(() => getSupabase().rpc("withdraw_user_consent", { p_kind: "ai" }));

export interface BasisItem { section: SectionKind; facilityId: string | null; code: string; count: number }
export interface BriefingSummary { summary: string; generatedAt: string; total: number; items: BasisItem[] }
export type SummaryResult = { ok: true; data: BriefingSummary } | { ok: false; code: AiErrorCode };

function parseSummary(data: unknown): BriefingSummary | null {
  if (!isRow(data) || !isRow(data.basis) || !Array.isArray(data.basis.items)) return null;
  const summary = str(data.summary);
  const generatedAt = str(data.generatedAt);
  const total = num(data.basis.total);
  if (!summary || !generatedAt || total === null) return null;
  const items = data.basis.items.flatMap((item): BasisItem[] => {
    if (!isRow(item)) return [];
    const section = SECTION_KINDS.find((kind) => kind === item.section);
    const code = str(item.code);
    const count = num(item.count);
    return section && code && count !== null ? [{ section, code, count, facilityId: str(item.facilityId) }] : [];
  });
  return { summary, generatedAt, total, items };
}

/** A refused call keeps `{ error: CODE }` in the unread answer. Anything unknown is "could not be prepared". */
export async function refusal(error: unknown): Promise<AiErrorCode> {
  const context = isRow(error) ? error.context : null;
  if (!(context instanceof Response)) return "CONSOLE_AI_FAILED";
  try {
    const body: unknown = await context.json();
    return (isRow(body) ? AI_ERROR_CODES.find((code) => code === body.error) : undefined) ?? "CONSOLE_AI_FAILED";
  } catch {
    return "CONSOLE_AI_FAILED";
  }
}

export async function requestBriefingSummary(request: { orgId: string; facilityId: string | null; locale: "tr" | "en" }): Promise<SummaryResult> {
  const { orgId, facilityId, locale } = request;
  try {
    const { data, error } = await getSupabase().functions.invoke<unknown>("org-console-ai", {
      body: { feature: "briefing", orgId, locale, ...(facilityId ? { facilityId } : {}) },
      timeout: SUMMARY_TIMEOUT_MS,
    });
    if (error) return { ok: false, code: await refusal(error) };
    const parsed = parseSummary(data);
    return parsed ? { ok: true, data: parsed } : { ok: false, code: "CONSOLE_AI_FAILED" };
  } catch {
    return { ok: false, code: "CONSOLE_AI_FAILED" };
  }
}
