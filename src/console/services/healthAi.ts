import { isRow, num, str, type Row } from "./call";
import { refusal, type AiErrorCode } from "./consoleAi";
import { getSupabase } from "./supabase";

/** Console AI, wave 4: the three features that send health text. The server reads every text itself. */
const TIMEOUT_MS = 30_000;

export type AiResult<T> = { ok: true; data: T } | { ok: false; code: AiErrorCode; detail?: string };

const fail = (code: AiErrorCode = "CONSOLE_AI_FAILED", detail?: string) => ({ ok: false as const, code, ...(detail ? { detail } : {}) });
const list = <T>(value: unknown, parse: (row: Row) => T | null): T[] =>
  Array.isArray(value) ? value.flatMap((item) => (isRow(item) ? (parse(item) ?? []) : []) as T[]) : [];

const RPC_CODES: readonly AiErrorCode[] = [
  "CONSOLE_AI_OFF", "CONSOLE_AI_FEATURE_OFF", "CONSOLE_AI_HEALTH_OFF", "ORG_DEMO_READ_ONLY", "ORG_CONTRACT_INACTIVE",
  "ORG_CONSENT_REQUIRED", "HEALTH_TEXT_CONSENT_REQUIRED", "FAMILY_NOT_ALLOWED", "NOT_ALLOWED", "NOT_FOUND",
];

/** A read through SQL: the refusal is the exception message, its reason the detail. */
async function read<T>(name: string, args: Record<string, unknown>, parse: (data: unknown) => T | null): Promise<AiResult<T>> {
  try {
    const { data, error } = await getSupabase().rpc(name, args);
    if (error) return fail(RPC_CODES.find((code) => code === error.message) ?? "CONSOLE_AI_FAILED", str(error.details) ?? undefined);
    const parsed = parse(data);
    return parsed === null ? fail() : { ok: true, data: parsed };
  } catch {
    return fail();
  }
}

/** A request to the model, through the Edge Function. */
async function invoke<T>(body: Record<string, unknown>, parse: (data: Row) => T | null): Promise<AiResult<T>> {
  try {
    const { data, error } = await getSupabase().functions.invoke<unknown>("org-console-ai", { body, timeout: TIMEOUT_MS });
    if (error) return fail(await refusal(error));
    const parsed = isRow(data) ? parse(data) : null;
    return parsed === null ? fail() : { ok: true, data: parsed };
  } catch {
    return fail();
  }
}

export interface HandoverScope { orgId: string; unitId: string | null; patientId: string | null; hours: 12 | 24 }
export interface HandoverSource {
  id: string;
  type: string;
  at: string;
  patientName: string;
  text: string | null;
  category: string | null;
  done: number | null;
  skipped: { title: string; reason: string | null }[];
}
/** `resident`: a facility resident asked for by person, whose summary is written from notes like a unit's. */
export interface HandoverSources { mode: string; items: HandoverSource[]; exceptionsOnly: boolean; skippedGeneral: number; truncated: boolean }

function parseSource(row: Row): HandoverSource | null {
  const [id, type, at] = [str(row.id), str(row.type), str(row.at)];
  if (!id || !type || !at) return null;
  const detail = isRow(row.detail) ? row.detail : {};
  return {
    id, type, at,
    patientName: str(row.patient_name) ?? "",
    text: str(row.text),
    category: str(row.category),
    done: num(detail.done),
    skipped: list(detail.skipped, (task) => {
      const title = str(task.title);
      return title ? { title, reason: str(task.reason) } : null;
    }),
  };
}

export const fetchHandoverSources = ({ orgId, unitId, patientId, hours }: HandoverScope) =>
  read<HandoverSources>("console_handover_sources", { p_org_id: orgId, p_unit_id: unitId, p_hours: hours, p_org_patient_id: patientId }, (data) =>
    isRow(data) && Array.isArray(data.items)
      ? { mode: str(data.mode) ?? "", items: list(data.items, parseSource), exceptionsOnly: data.exceptions_only === true, skippedGeneral: num(data.skipped_general) ?? 0, truncated: data.truncated === true }
      : null);

export interface SummaryLine { text: string; patientName: string; sources: { id: string; type: string; at: string }[] }
/** A record the server read that no line of the summary stands for (CONSOLE-AI-CONTRACT §14). */
export interface OmittedRecord { id: string; at: string; patientName: string }
export interface HandoverSummary { items: SummaryLine[]; omitted: OmittedRecord[]; generatedAt: string }

export const requestHandover = ({ orgId, unitId, patientId, hours }: HandoverScope, locale: "tr" | "en") =>
  invoke<HandoverSummary>({ feature: "handover", orgId, hours, locale, ...(unitId ? { unitId } : { patientId }) }, (data) => {
    const generatedAt = str(data.generatedAt);
    const items = list(data.items, (row): SummaryLine | null => {
      const text = str(row.text);
      const sources = list(row.sources, (source) => {
        const [id, type, at] = [str(source.id), str(source.type), str(source.at)];
        return id && type && at ? { id, type, at } : null;
      });
      return text && sources.length > 0 ? { text, patientName: str(row.patientName) ?? "", sources } : null;
    });
    const omitted = list(data.omitted, (row): OmittedRecord | null => {
      const [id, at] = [str(row.id), str(row.at)];
      return id && at ? { id, at, patientName: str(row.patientName) ?? "" } : null;
    });
    return generatedAt && items.length > 0 ? { items, omitted, generatedAt } : null;
  });

export type FamilyKind = "visit" | "day" | "incident";
export interface FamilyAsk { patientId: string; kind: FamilyKind; sourceId: string | null; includeDescription: boolean }
/** One row of `console_family_facts`: a code and the fields that code carries. */
export interface FamilyFact extends Readonly<Record<string, unknown>> { id: string; code: string }
export interface FamilyFacts { patientName: string; facts: FamilyFact[] }

/** A count with nothing done yet ("8 planned, 0 done") would only worry a relative in the middle of the day. */
const isWorthTelling = (fact: FamilyFact): boolean => {
  if (fact.code === "care") return Number(fact.done) > 0;
  if (fact.code === "doses") return Number(fact.given) > 0 || Number(fact.not_given) > 0;
  return true;
};

export const fetchFamilyFacts = ({ patientId, kind, sourceId, includeDescription }: FamilyAsk) =>
  read<FamilyFacts>("console_family_facts", { p_org_patient_id: patientId, p_kind: kind, p_source_id: sourceId, p_include_description: includeDescription }, (data) => {
    if (!isRow(data) || !Array.isArray(data.facts)) return null;
    const patientName = str(data.patient_name);
    const facts = list(data.facts, (row): FamilyFact | null => {
      const [id, code] = [str(row.id), str(row.code)];
      return id && code ? { ...row, id, code } : null;
    });
    return patientName ? { patientName, facts: facts.filter(isWorthTelling) } : null;
  });

export interface FamilyDraftAnswer { draft: string; factIds: string[]; generatedAt: string }

export const requestFamilyDraft = (orgId: string, ask: FamilyAsk, language: string, locale: "tr" | "en") =>
  invoke<FamilyDraftAnswer>(
    { feature: "family", orgId, patientId: ask.patientId, kind: ask.kind, includeDescription: ask.includeDescription, language, locale, ...(ask.sourceId ? { sourceId: ask.sourceId } : {}) },
    (data) => {
      const [draft, generatedAt] = [str(data.draft), str(data.generatedAt)];
      const factIds = Array.isArray(data.factIds) ? data.factIds.filter((id): id is string => typeof id === "string") : [];
      return draft && generatedAt ? { draft, factIds, generatedAt } : null;
    },
  );

export const TRANSLATE_LIMIT = 1000;
export type TranslateSource = "handover" | "incident" | "incident_action" | "incident_update" | "care_log" | "assessment" | "shift";
export type Translation = { status: "same_language" } | { status: "translated"; translation: string };

export const requestTranslation = (orgId: string, source: TranslateSource, id: string, target: "tr" | "en") =>
  invoke<Translation>({ feature: "translate", orgId, source, id, target, locale: target }, (data) => {
    if (data.status === "same_language") return { status: "same_language" };
    const translation = str(data.translation);
    return data.status === "translated" && translation ? { status: "translated", translation } : null;
  });
