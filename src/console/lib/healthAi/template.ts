import type { FamilyFact } from "../../services/healthAi";
import { TEMPLATE_WORDS, type MessageLanguage, type TemplateWords } from "./templateWords";

export const MESSAGE_LIMIT = 800;

const fill = (sentence: string, values: Record<string, unknown>): string =>
  sentence.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));

const pick = (table: Readonly<Record<string, string>>, key: unknown): string | null => (typeof key === "string" ? (table[key] ?? null) : null);

/** "2026-12-28" as "28 December" in the message language; the day is already the organisation's local day. */
export function messageDate(day: unknown, language: MessageLanguage): string {
  const date = new Date(`${String(day)}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(language, { day: "numeric", month: "long", timeZone: "UTC" }).format(date);
}

export const greeting = (name: string, language: MessageLanguage): string => fill(TEMPLATE_WORDS[language].greeting, { name });

export function factLines(fact: FamilyFact, words: TemplateWords, language: MessageLanguage): string[] {
  const date = messageDate(fact.date, language);
  if (fact.code === "visit") return [fill(fact.to ? words.visit : words.visitOpen, { date, from: fact.from, to: fact.to })];
  if (fact.code === "task_done") return [fill(words.taskDone, { title: fact.title })];
  if (fact.code === "task_skipped") return [fill(words.taskSkipped, { title: fact.title })];
  if (fact.code === "doses") return [fill(words.doses, fact)];
  if (fact.code === "care") {
    const category = pick(words.careCategory, fact.category);
    return category ? [fill(words.care, { ...fact, category })] : [];
  }
  if (fact.code === "resident_status") return [pick(words.status, fact.status) ?? words.status.away];
  if (fact.code !== "incident") return [];
  const notified = Array.isArray(fact.notified) ? fact.notified : [];
  const who = notified.flatMap((code) => pick(words.toldWho, code) ?? []).join(", ");
  return [
    fill(words.incident, { kind: pick(words.incidentKind, fact.kind) ?? words.incidentKind.other, date, time: fact.time }),
    ...(who ? [fill(words.told, { who })] : []),
    ...(typeof fact.description === "string" && fact.description ? [fill(words.description, { text: fact.description })] : []),
  ];
}

export interface TemplateInput {
  facts: readonly FamilyFact[];
  kind: "visit" | "day" | "incident";
  language: MessageLanguage;
  contact: string;
  patient: string;
  /** The organisation's local day, for the heading of the daily summary. */
  day: string;
}

/** The message without a model. Whole lines are dropped, never cut, to stay within the limit. */
export function buildTemplate({ facts, kind, language, contact, patient, day }: TemplateInput): string {
  const words = TEMPLATE_WORDS[language];
  const lead = fill({ visit: words.visitLead, day: words.dayLead, incident: words.incidentLead }[kind], { patient, date: messageDate(day, language) });
  const head = `${greeting(contact, language)}\n\n${lead}`;
  const body = facts.flatMap((fact) => factLines(fact, words, language)).reduce((text, line) => {
    const next = `${text}\n${line}`;
    return next.length + words.closing.length + 2 <= MESSAGE_LIMIT ? next : text;
  }, head);
  return `${body}\n\n${words.closing}`;
}
